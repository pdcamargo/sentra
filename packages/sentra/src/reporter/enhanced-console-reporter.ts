/**
 * Enhanced console reporter with real-time updates from event stream
 */

import chalk from "chalk";
import type { TestEventAggregator } from "../events/aggregator.js";
import type { TestEvent } from "../events/types.js";

interface WorkerState {
  id: string;
  currentFile?: string;
  currentTest?: string;
  currentCommand?: string;
  status: "idle" | "running";
}

export class EnhancedConsoleReporter {
  private startTime = 0;
  private workers = new Map<string, WorkerState>();
  private testResults = new Map<
    string,
    { name: string; status: "passed" | "failed" | "timeout"; duration: number }
  >();
  private totalTests = 0;
  private completedTests = 0;
  private passedTests = 0;
  private failedTests = 0;
  private currentFileCount = 0;
  private totalFiles = 0;

  constructor(private eventAggregator: TestEventAggregator) {
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    this.eventAggregator.on("event", (event: TestEvent) => {
      this.handleEvent(event);
    });
  }

  onStart(): void {
    this.startTime = Date.now();
    console.log(chalk.bold.cyan("\n🚀 Starting test run...\n"));
  }

  private handleEvent(event: TestEvent): void {
    switch (event.type) {
      case "run:start":
        this.totalFiles = event.totalFiles;
        console.log(
          chalk.gray(`Found ${event.totalFiles} test file(s)\n`),
        );
        break;

      case "file:start":
        this.currentFileCount++;
        const workerInfo = event.workerId ? ` [${event.workerId}]` : "";
        console.log(
          chalk.bold.white(
            `\n[${this.currentFileCount}/${this.totalFiles}]${workerInfo} ${this.getFileName(event.filePath)}`,
          ),
        );

        // Track worker state
        if (event.workerId) {
          this.workers.set(event.workerId, {
            id: event.workerId,
            currentFile: event.filePath,
            status: "running",
          });
        }
        break;

      case "test:start":
        this.totalTests++;
        const testWorkerInfo = event.workerId ? `[${event.workerId}] ` : "";

        // Update worker state
        if (event.workerId) {
          const worker = this.workers.get(event.workerId);
          if (worker) {
            worker.currentTest = event.testName;
          }
        }

        // Show test starting (with spinner)
        const testPath = event.suitePath.length > 0
          ? `${event.suitePath.join(" › ")} › ${event.testName}`
          : event.testName;

        console.log(
          chalk.gray(`  ${testWorkerInfo}⏳ ${testPath}`),
        );
        break;

      case "command:start":
        // Update worker state with current command
        if (event.workerId) {
          const worker = this.workers.get(event.workerId);
          if (worker) {
            worker.currentCommand = this.formatCommand(
              event.command,
              event.target,
              event.args,
            );
          }
        }
        break;

      case "assertion:start":
        // Could show assertion if verbose mode enabled
        break;

      case "test:end":
        this.completedTests++;
        const result = event.result;

        // Store result
        this.testResults.set(event.testId, {
          name: result.name,
          status: result.status as "passed" | "failed" | "timeout",
          duration: result.duration,
        });

        // Clear previous line and print result
        process.stdout.write("\r\x1b[K"); // Clear line

        const endTestPath = result.name;
        const duration = this.formatDuration(result.duration);

        switch (result.status) {
          case "passed":
            this.passedTests++;
            console.log(
              chalk.green(`  ✓ ${endTestPath}`) +
                chalk.gray(` (${duration})`),
            );
            break;

          case "failed":
          case "timeout":
            this.failedTests++;
            const failIcon = result.status === "timeout" ? "⏱" : "✗";
            console.log(chalk.red(`  ${failIcon} ${endTestPath}`));
            if (result.error) {
              console.log(chalk.red(`    ${result.error.message}`));
            }
            break;

          case "skipped":
            console.log(chalk.yellow(`  ⊘ ${endTestPath} (skipped)`));
            break;
        }

        // Clear worker state
        if (event.workerId) {
          const worker = this.workers.get(event.workerId);
          if (worker) {
            worker.currentTest = undefined;
            worker.currentCommand = undefined;
          }
        }
        break;

      case "file:end":
        const filePassRate = event.passedTests / (event.passedTests + event.failedTests) * 100;
        const fileStats = `${event.passedTests} passed, ${event.failedTests} failed`;
        const fileColor = event.failedTests === 0 ? chalk.green : chalk.yellow;

        console.log(
          fileColor(
            `  └─ ${fileStats} (${this.formatDuration(event.duration)})`,
          ),
        );

        // Clear worker file state
        if (event.workerId) {
          const worker = this.workers.get(event.workerId);
          if (worker) {
            worker.currentFile = undefined;
            worker.status = "idle";
          }
        }
        break;

      case "run:end":
        this.printSummary(event);
        break;
    }
  }

  private formatCommand(
    command: string,
    target?: string,
    args?: any[],
  ): string {
    if (target) {
      return `${target}.${command}(${args?.map((a) => JSON.stringify(a)).join(", ") || ""})`;
    }
    return `${command}(${args?.map((a) => JSON.stringify(a)).join(", ") || ""})`;
  }

  private getFileName(filePath: string): string {
    const parts = filePath.split("/");
    return parts[parts.length - 1];
  }

  private formatDuration(ms: number): string {
    if (ms < 1000) {
      return `${ms}ms`;
    }
    return `${(ms / 1000).toFixed(2)}s`;
  }

  private printSummary(runEndEvent: {
    duration: number;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    skippedTests: number;
  }): void {
    console.log("\n" + chalk.bold("Test Results:"));
    console.log(chalk.gray("━".repeat(60)));

    const totalDuration = this.formatDuration(runEndEvent.duration);

    // Stats line
    console.log();
    console.log(
      chalk.green(`  ✓ ${runEndEvent.passedTests} passed`) +
        chalk.gray(" | ") +
        chalk.red(`✗ ${runEndEvent.failedTests} failed`) +
        chalk.gray(" | ") +
        chalk.yellow(`⊘ ${runEndEvent.skippedTests} skipped`),
    );

    console.log(
      chalk.gray(
        `  Total: ${runEndEvent.totalTests} tests across ${this.totalFiles} files`,
      ),
    );
    console.log(chalk.gray(`  Duration: ${totalDuration}`));

    // Worker stats if parallel
    if (this.workers.size > 1) {
      console.log(
        chalk.gray(`  Workers: ${this.workers.size} parallel workers used`),
      );
    }

    console.log();

    // Final verdict
    if (runEndEvent.failedTests === 0) {
      console.log(chalk.green.bold("✨ All tests passed!\n"));
    } else {
      console.log(
        chalk.red.bold(
          `❌ ${runEndEvent.failedTests} test(s) failed\n`,
        ),
      );
      process.exitCode = 1;
    }
  }

  async onComplete(): Promise<void> {
    // Event-driven reporter doesn't need additional completion logic
    // Everything is handled in real-time via events
  }
}
