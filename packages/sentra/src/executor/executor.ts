import type {
  TestSuite,
  Test,
  TestResult,
  SuiteResult,
  TestFixtures,
  HookFn,
} from '../types/test.js';
import type { Browser, BrowserContext, Page } from '../types/browser.js';
import type { TestEventAggregator } from '../events/aggregator.js';
import { InstrumentedChromiumPage } from '../browser/instrumented-page.js';
import { TestContext } from '../test/context.js';
import { expect as basicExpect } from '../expect/index.js';
import {
  generateCommandId,
  generateTestId,
  generateSuiteId,
  generateFileId,
  serializeError,
} from '../events/utils.js';

export class TestExecutor {
  constructor(
    private browser: Browser,
    private config: { timeout: number; retries: number; baseURL?: string },
    private eventAggregator?: TestEventAggregator,
    private fileId?: string,
    private workerId?: string,
  ) {}

  async runSuite(suite: TestSuite, suitePath: string[] = []): Promise<SuiteResult> {
    const startTime = Date.now();
    const currentSuitePath = [...suitePath, suite.name];
    const suiteId = generateSuiteId(this.fileId || 'unknown', currentSuitePath);

    // Emit suite start event
    if (this.eventAggregator && this.fileId) {
      this.eventAggregator.emitEvent({
        id: generateCommandId(),
        type: 'suite:start',
        suiteId,
        fileId: this.fileId,
        name: suite.name,
        suitePath: currentSuitePath,
        timestamp: Date.now(),
        workerId: this.workerId,
      });
    }

    // Create browser context for this suite
    const context = await this.browser.newContext({
      baseURL: this.config.baseURL,
    });

    try {
      // Run beforeAll hooks
      await this.runHooks(suite.beforeAll, { context, browser: this.browser });

      // Run tests
      const testResults: TestResult[] = [];
      for (const test of suite.tests) {
        if (test.skip) {
          testResults.push({
            name: test.name,
            status: 'skipped',
            duration: 0,
            retry: 0,
          });
          continue;
        }

        const result = await this.runTest(test, context, currentSuitePath, suiteId);
        testResults.push(result);
      }

      // Run nested suites
      const suiteResults: SuiteResult[] = [];
      for (const childSuite of suite.suites) {
        const result = await this.runSuite(childSuite, currentSuitePath);
        suiteResults.push(result);
      }

      // Run afterAll hooks
      await this.runHooks(suite.afterAll, { context, browser: this.browser });

      // Emit suite end event
      if (this.eventAggregator) {
        this.eventAggregator.emitEvent({
          id: generateCommandId(),
          type: 'suite:end',
          suiteId,
          duration: Date.now() - startTime,
          timestamp: Date.now(),
          workerId: this.workerId,
        });
      }

      return {
        name: suite.name,
        tests: testResults,
        suites: suiteResults,
        duration: Date.now() - startTime,
      };
    } finally {
      await context.close();
    }
  }

  private async runTest(
    test: Test,
    context: BrowserContext,
    suitePath: string[],
    suiteId?: string,
  ): Promise<TestResult> {
    const maxRetries = this.config.retries;
    let lastError: Error | undefined;
    const testId = generateTestId(this.fileId || 'unknown', [...suitePath, test.name]);

    console.log('[DEBUG] Running test:', test.name);

    for (let retry = 0; retry <= maxRetries; retry++) {
      const startTime = Date.now();

      // Emit test start event
      if (this.eventAggregator && this.fileId) {
        this.eventAggregator.emitEvent({
          id: generateCommandId(),
          type: 'test:start',
          testId,
          fileId: this.fileId,
          suiteId,
          suitePath,
          testName: test.name,
          timeout: test.timeout || this.config.timeout,
          retryAttempt: retry,
          timestamp: Date.now(),
          workerId: this.workerId,
        });
      }

      try {
        // Create a new page for this test
        const rawPage = await context.newPage();
        console.log('[DEBUG] Created page for test:', test.name);

        // Wrap page with instrumented page if event aggregator is available
        const page: Page = this.eventAggregator
          ? new InstrumentedChromiumPage(
              (rawPage as any).puppeteerPage,
              this.config.baseURL,
              this.eventAggregator,
              testId,
            )
          : rawPage;

        try {
          // Create test context and context-aware expect
          const testContext = this.eventAggregator
            ? new TestContext(testId, this.eventAggregator)
            : null;

          const contextExpect = testContext ? testContext.createExpect() : basicExpect;

          // Create fixtures
          const fixtures: TestFixtures = {
            page,
            context,
            browser: this.browser,
            expect: contextExpect,
          };

          console.log('[DEBUG] About to run test function:', test.name);
          // Run test with timeout
          await this.runWithTimeout(test.fn(fixtures), test.timeout || this.config.timeout);
          console.log('[DEBUG] Test function completed:', test.name);

          const result: TestResult = {
            name: test.name,
            status: 'passed',
            duration: Date.now() - startTime,
            retry,
          };

          // Emit test end event
          if (this.eventAggregator) {
            this.eventAggregator.emitEvent({
              id: generateCommandId(),
              type: 'test:end',
              testId,
              result,
              timestamp: Date.now(),
              workerId: this.workerId,
            });
          }

          return result;
        } finally {
          // Always close the page
          if (!page.isClosed()) {
            console.log('[DEBUG] Closing page for test:', test.name);
            await page.close();
          }
        }
      } catch (error) {
        console.log('[DEBUG] Test error:', test.name, error);
        lastError = error instanceof Error ? error : new Error(String(error));

        // If this was the last retry, return failed result
        if (retry === maxRetries) {
          const result: TestResult = {
            name: test.name,
            status: lastError.message.includes('Timeout') ? 'timeout' : 'failed',
            duration: Date.now() - startTime,
            error: lastError,
            retry,
          };

          // Emit test end event
          if (this.eventAggregator) {
            this.eventAggregator.emitEvent({
              id: generateCommandId(),
              type: 'test:end',
              testId,
              result,
              timestamp: Date.now(),
              workerId: this.workerId,
            });
          }

          return result;
        }

        // Otherwise, retry
        continue;
      }
    }

    // Should never reach here, but TypeScript needs it
    return {
      name: test.name,
      status: 'failed',
      duration: 0,
      error: lastError,
      retry: maxRetries,
    };
  }

  private async runHooks(hooks: HookFn[], fixtures: Partial<TestFixtures>): Promise<void> {
    for (const hook of hooks) {
      await hook(fixtures);
    }
  }

  private async runWithTimeout<T>(promise: Promise<T> | void, timeout: number): Promise<T | void> {
    return Promise.race([
      promise,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout: Test exceeded ${timeout}ms`)), timeout)
      ),
    ]);
  }
}
