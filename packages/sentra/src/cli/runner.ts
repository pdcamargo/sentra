import { loadConfig } from '../config/index.js';
import { ChromiumProvider } from '../browser/index.js';
import { TestLoader, WebServer } from '../utils/index.js';
import { TestExecutor } from '../executor/index.js';
import { ConsoleReporter, EnhancedConsoleReporter } from '../reporter/index.js';
import { WorkerPool } from '../executor/worker-pool.js';
import { TestWorker, type TestWorkerOptions } from '../executor/test-worker.js';
import type { Config } from '../types/config.js';
import type { SuiteResult } from '../types/test.js';
import { TestEventAggregator } from '../events/aggregator.js';
import { generateFileId, generateCommandId } from '../events/utils.js';
import { UIServer } from '../ui/index.js';

export interface RunOptions {
  config?: string;
  ui?: boolean;
  uiPort?: number;
  uiOpen?: boolean;
}

export class TestRunner {
  private eventAggregator: TestEventAggregator;

  constructor() {
    this.eventAggregator = new TestEventAggregator();
  }

  /**
   * Run test files sequentially with a single browser instance.
   */
  private async runSequential(
    testFiles: string[],
    config: Config,
    reporter: ConsoleReporter | EnhancedConsoleReporter
  ): Promise<void> {
    const provider = new ChromiumProvider();
    const browser = await provider.launch({
      headless: config.browser.headless,
      viewport: config.browser.viewport,
      ...config.browser.launchOptions,
    });

    try {
      const loader = new TestLoader();

      for (const testFile of testFiles) {
        console.log('[DEBUG] Loading test file:', testFile);
        const suite = await loader.loadTestFile(testFile);
        console.log('[DEBUG] Suite loaded:', suite.name, 'Tests:', suite.tests.length);

        const fileId = generateFileId(testFile);

        // Emit file start event
        this.eventAggregator.emitEvent({
          id: generateCommandId(),
          type: 'file:start',
          fileId,
          filePath: testFile,
          testCount: suite.tests.length,
          timestamp: Date.now(),
        });

        // Create executor with event aggregator
        const executor = new TestExecutor(
          browser,
          {
            timeout: config.timeout,
            retries: config.retries,
            baseURL: config.baseURL,
          },
          this.eventAggregator,
          fileId,
        );

        // Run suite
        console.log('[DEBUG] Running suite:', suite.name);
        const startTime = Date.now();
        const result = await executor.runSuite(suite);
        console.log('[DEBUG] Suite completed. Results:', result.tests.length, 'tests');

        // Emit file end event
        const passedTests = result.tests.filter((t) => t.status === 'passed').length;
        const failedTests = result.tests.filter(
          (t) => t.status === 'failed' || t.status === 'timeout',
        ).length;
        const skippedTests = result.tests.filter((t) => t.status === 'skipped').length;

        this.eventAggregator.emitEvent({
          id: generateCommandId(),
          type: 'file:end',
          fileId,
          filePath: testFile,
          duration: Date.now() - startTime,
          passedTests,
          failedTests,
          skippedTests,
          timestamp: Date.now(),
        });

        // Report results (only for non-event-driven reporters)
        if ('onSuiteResult' in reporter && typeof reporter.onSuiteResult === 'function') {
          reporter.onSuiteResult(result);
        }
      }
    } finally {
      // Always close browser
      await browser.close();
    }
  }

  /**
   * Run test files in parallel using a worker pool.
   */
  private async runParallel(
    testFiles: string[],
    config: Config,
    reporter: ConsoleReporter | EnhancedConsoleReporter,
    maxWorkers: number
  ): Promise<void> {
    console.log(`[DEBUG] Running tests in parallel with ${maxWorkers} workers`);

    // Create worker pool
    const pool = new WorkerPool<SuiteResult>({
      maxWorkers,
    });

    // Enqueue all test files
    let workerCounter = 0;
    for (const testFile of testFiles) {
      const workerId = `worker-${workerCounter++}`;

      pool.enqueue({
        execute: async () => {
          console.log('[DEBUG] Worker executing:', testFile);

          // Create worker options with event aggregator
          const workerOptions: TestWorkerOptions = {
            timeout: config.timeout,
            retries: config.retries,
            baseURL: config.baseURL,
            headless: config.browser.headless,
            viewport: config.browser.viewport,
            launchOptions: config.browser.launchOptions,
            eventAggregator: this.eventAggregator,
            workerId,
          };

          const worker = new TestWorker(testFile, workerOptions);
          const result = await worker.execute();
          console.log('[DEBUG] Worker completed:', testFile);

          // Report results immediately as they complete (only for non-event-driven reporters)
          if ('onSuiteResult' in reporter && typeof reporter.onSuiteResult === 'function') {
            reporter.onSuiteResult(result);
          }

          return result;
        },
      });
    }

    // Wait for all workers to complete
    await pool.waitForCompletion();

    // Check for errors
    const errors = pool.getErrors();
    if (errors.length > 0) {
      console.error(`[ERROR] ${errors.length} test file(s) failed to execute:`);
      for (const error of errors) {
        console.error(error.message);
      }
    }

    const status = pool.getStatus();
    console.log(
      `[DEBUG] Parallel execution completed. Completed: ${status.completedTasks}, Errors: ${status.errors}`
    );
  }

  async run(options: RunOptions = {}): Promise<void> {
    // Load configuration
    const config = await loadConfig(options.config);

    // Merge CLI options with config
    const uiEnabled = options.ui ?? config.ui?.enabled ?? false;
    const uiPort = options.uiPort ?? config.ui?.port ?? 9223;
    const uiOpen = options.uiOpen !== undefined ? options.uiOpen : (config.ui?.open ?? true);

    // Start UI server if enabled
    let uiServer: UIServer | null = null;
    if (uiEnabled) {
      uiServer = new UIServer(this.eventAggregator, { port: uiPort, open: uiOpen });
      await uiServer.start();
      console.log(`UI server started at http://localhost:${uiPort}`);
    }

    // Start web server if configured
    let webServer: WebServer | null = null;
    if (config.webServer) {
      webServer = new WebServer(config.webServer);
      await webServer.start();
    }

    const runStartTime = Date.now();

    try {
      // Create enhanced reporter with event aggregator
      const reporter = new EnhancedConsoleReporter(this.eventAggregator);
      reporter.onStart();

      // Discover test files
      const loader = new TestLoader();
      const testDir = config.testDir || './tests';
      const testFiles = await loader.discoverTests(config.testMatch, testDir);

      console.log('[DEBUG] Test files discovered:', testFiles);

      if (testFiles.length === 0) {
        console.log('No test files found');
        return;
      }

      // Count total tests (approximate, we'll update as we discover)
      // For now, emit run:start with file count
      this.eventAggregator.emitEvent({
        id: generateCommandId(),
        type: 'run:start',
        config,
        totalTests: 0, // Will be updated as we run tests
        totalFiles: testFiles.length,
        timestamp: Date.now(),
      });

      // Determine execution mode based on workers config
      const workers = config.workers || 1;

      if (workers === 1) {
        // Sequential execution (backward compatible)
        await this.runSequential(testFiles, config, reporter);
      } else {
        // Parallel execution with worker pool
        await this.runParallel(testFiles, config, reporter, workers);
      }

      // Get final stats
      const stats = this.eventAggregator.getStats();
      const testEndEvents = this.eventAggregator.getEventsByType('test:end');
      const passedTests = testEndEvents.filter(
        (e) => e.result.status === 'passed',
      ).length;
      const failedTests = testEndEvents.filter(
        (e) => e.result.status === 'failed' || e.result.status === 'timeout',
      ).length;
      const skippedTests = testEndEvents.filter(
        (e) => e.result.status === 'skipped',
      ).length;

      // Emit run:end event
      this.eventAggregator.emitEvent({
        id: generateCommandId(),
        type: 'run:end',
        duration: Date.now() - runStartTime,
        totalTests: testEndEvents.length,
        passedTests,
        failedTests,
        skippedTests,
        timestamp: Date.now(),
      });

      // Complete
      await reporter.onComplete();
    } finally {
      // Always stop servers if we started them
      if (webServer) {
        await webServer.stop();
      }
      if (uiServer) {
        await uiServer.stop();
      }
    }
  }
}
