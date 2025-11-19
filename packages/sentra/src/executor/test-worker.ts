import { ChromiumProvider } from "../browser/index.js";
import { TestLoader } from "../utils/index.js";
import { TestExecutor } from "./executor.js";
import type { Browser } from "../types/browser.js";
import type { SuiteResult } from "../types/test.js";
import type { TestEventAggregator } from "../events/aggregator.js";
import { generateFileId, generateCommandId } from "../events/utils.js";

export interface TestWorkerOptions {
  timeout: number;
  retries: number;
  baseURL?: string;
  headless: boolean;
  viewport?: { width: number; height: number };
  launchOptions?: Record<string, unknown>;
  eventAggregator?: TestEventAggregator;
  workerId?: string;
}

/**
 * Encapsulates the execution of a single test file with its own browser instance.
 * Used by WorkerPool to run test files in parallel.
 */
export class TestWorker {
  private testFile: string;
  private options: TestWorkerOptions;
  private browser: Browser | null = null;

  constructor(testFile: string, options: TestWorkerOptions) {
    this.testFile = testFile;
    this.options = options;
  }

  /**
   * Execute the test file and return the results.
   * Manages browser lifecycle internally.
   */
  async execute(): Promise<SuiteResult> {
    const provider = new ChromiumProvider();
    const fileId = generateFileId(this.testFile);

    try {
      // Launch dedicated browser instance for this worker
      this.browser = await provider.launch({
        headless: this.options.headless,
        viewport: this.options.viewport,
        ...this.options.launchOptions,
      });

      // Load test file with isolated registry for parallel execution
      const loader = new TestLoader();
      const suite = await loader.loadTestFile(this.testFile, true);

      // Emit file start event
      if (this.options.eventAggregator) {
        this.options.eventAggregator.emitEvent({
          id: generateCommandId(),
          type: "file:start",
          fileId,
          filePath: this.testFile,
          testCount: suite.tests.length,
          timestamp: Date.now(),
          workerId: this.options.workerId,
        });
      }

      // Create executor with event aggregator
      const executor = new TestExecutor(
        this.browser,
        {
          timeout: this.options.timeout,
          retries: this.options.retries,
          baseURL: this.options.baseURL,
        },
        this.options.eventAggregator,
        fileId,
        this.options.workerId,
      );

      // Run suite and return results
      const startTime = Date.now();
      const result = await executor.runSuite(suite);

      // Emit file end event
      if (this.options.eventAggregator) {
        const passedTests = result.tests.filter((t) => t.status === "passed")
          .length;
        const failedTests = result.tests.filter(
          (t) => t.status === "failed" || t.status === "timeout",
        ).length;
        const skippedTests = result.tests.filter((t) => t.status === "skipped")
          .length;

        this.options.eventAggregator.emitEvent({
          id: generateCommandId(),
          type: "file:end",
          fileId,
          filePath: this.testFile,
          duration: Date.now() - startTime,
          passedTests,
          failedTests,
          skippedTests,
          timestamp: Date.now(),
          workerId: this.options.workerId,
        });
      }

      return result;
    } finally {
      // Always clean up browser
      if (this.browser) {
        await this.browser.close();
        this.browser = null;
      }
    }
  }

  /**
   * Get the test file path this worker is executing.
   */
  getTestFile(): string {
    return this.testFile;
  }
}
