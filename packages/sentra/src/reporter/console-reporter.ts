import chalk from 'chalk';
import type { SuiteResult, TestResult } from '../types/test.js';

export class ConsoleReporter {
  private totalTests = 0;
  private passedTests = 0;
  private failedTests = 0;
  private skippedTests = 0;
  private startTime = 0;
  private allTests: TestResult[] = [];
  private reportMutex: Promise<void> = Promise.resolve();

  onStart(): void {
    this.startTime = Date.now();
    console.log(chalk.bold('\n🏃 Running tests...\n'));
  }

  onSuiteResult(result: SuiteResult, depth: number = 0): void {
    // Acquire mutex to prevent interleaved output in parallel execution
    this.reportMutex = this.reportMutex.then(async () => {
      this.printSuite(result, depth);
    });
  }

  async onComplete(): Promise<void> {
    // Wait for all pending reports to complete
    await this.reportMutex;

    const duration = Date.now() - this.startTime;

    console.log('\n' + chalk.bold('Test Summary:'));
    console.log(chalk.gray('─'.repeat(50)));

    // Show passed tests
    if (this.passedTests > 0) {
      console.log(chalk.green.bold(`\n✓ ${this.passedTests} passed`));
      const passedTests = this.allTests.filter(t => t.status === 'passed');
      for (const test of passedTests) {
        console.log(chalk.green(`  ✓ ${test.name}`));
      }
    }

    // Show failed tests
    if (this.failedTests > 0) {
      console.log(chalk.red.bold(`\n✗ ${this.failedTests} failed`));
      const failedTests = this.allTests.filter(t => t.status === 'failed' || t.status === 'timeout');
      for (const test of failedTests) {
        console.log(chalk.red(`  ✗ ${test.name}`));
      }
    }

    // Show skipped tests
    if (this.skippedTests > 0) {
      console.log(chalk.yellow.bold(`\n⊘ ${this.skippedTests} skipped`));
      const skippedTests = this.allTests.filter(t => t.status === 'skipped');
      for (const test of skippedTests) {
        console.log(chalk.yellow(`  ⊘ ${test.name}`));
      }
    }

    console.log(chalk.gray(`\nTime: ${this.formatDuration(duration)}`));

    if (this.failedTests === 0) {
      console.log(chalk.green.bold('\n✨ All tests passed!\n'));
    } else {
      console.log(chalk.red.bold('\n❌ Some tests failed\n'));
    }
  }

  private printSuite(result: SuiteResult, depth: number): void {
    const indent = '  '.repeat(depth);

    if (result.name !== 'root') {
      console.log(chalk.bold(`${indent}${result.name}`));
    }

    // Print tests
    for (const test of result.tests) {
      this.printTest(test, depth + (result.name !== 'root' ? 1 : 0));
    }

    // Print nested suites
    for (const suite of result.suites) {
      this.printSuite(suite, depth + 1);
    }
  }

  private printTest(test: TestResult, depth: number): void {
    const indent = '  '.repeat(depth);
    this.totalTests++;
    this.allTests.push(test);

    switch (test.status) {
      case 'passed':
        this.passedTests++;
        console.log(
          chalk.green(`${indent}✓ ${test.name}`) +
          chalk.gray(` (${this.formatDuration(test.duration)})`)
        );
        break;

      case 'failed':
        this.failedTests++;
        console.log(chalk.red(`${indent}✗ ${test.name}`));
        if (test.error) {
          console.log(chalk.red(`${indent}  ${test.error.message}`));
          if (test.error.stack) {
            const stack = test.error.stack
              .split('\n')
              .slice(1, 4)
              .map((line) => `${indent}    ${line.trim()}`)
              .join('\n');
            console.log(chalk.gray(stack));
          }
        }
        break;

      case 'skipped':
        this.skippedTests++;
        console.log(chalk.yellow(`${indent}⊘ ${test.name} (skipped)`));
        break;

      case 'timeout':
        this.failedTests++;
        console.log(chalk.red(`${indent}✗ ${test.name} (timeout)`));
        if (test.error) {
          console.log(chalk.red(`${indent}  ${test.error.message}`));
        }
        break;
    }
  }

  private formatDuration(ms: number): string {
    if (ms < 1000) {
      return `${ms}ms`;
    }
    return `${(ms / 1000).toFixed(2)}s`;
  }
}
