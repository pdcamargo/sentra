import type { TestSuiteResult } from "../types/test.js";

export interface WorkerTask<T> {
  execute: () => Promise<T>;
}

export interface WorkerPoolOptions {
  maxWorkers: number;
}

/**
 * Manages a pool of workers to execute tasks in parallel with a configurable concurrency limit.
 * Tasks are queued and executed as workers become available.
 */
export class WorkerPool<T> {
  private maxWorkers: number;
  private activeWorkers = 0;
  private queue: WorkerTask<T>[] = [];
  private results: T[] = [];
  private errors: Error[] = [];
  private resolveCompletion: (() => void) | null = null;

  constructor(options: WorkerPoolOptions) {
    this.maxWorkers = Math.max(1, options.maxWorkers);
  }

  /**
   * Add a task to the queue. If workers are available, starts execution immediately.
   */
  enqueue(task: WorkerTask<T>): void {
    this.queue.push(task);
    this.processQueue();
  }

  /**
   * Add multiple tasks to the queue at once.
   */
  enqueueAll(tasks: WorkerTask<T>[]): void {
    this.queue.push(...tasks);
    this.processQueue();
  }

  /**
   * Wait for all queued and active tasks to complete.
   * Returns all results collected from successful task executions.
   */
  async waitForCompletion(): Promise<T[]> {
    // If no tasks and no active workers, return immediately
    if (this.queue.length === 0 && this.activeWorkers === 0) {
      return this.results;
    }

    // Wait for all tasks to complete
    await new Promise<void>((resolve) => {
      this.resolveCompletion = resolve;
    });

    return this.results;
  }

  /**
   * Process the queue by starting tasks up to the max worker limit.
   */
  private processQueue(): void {
    while (this.queue.length > 0 && this.activeWorkers < this.maxWorkers) {
      const task = this.queue.shift();
      if (task) {
        this.executeTask(task);
      }
    }
  }

  /**
   * Execute a single task in a worker.
   */
  private async executeTask(task: WorkerTask<T>): Promise<void> {
    this.activeWorkers++;

    try {
      const result = await task.execute();
      this.results.push(result);
    } catch (error) {
      this.errors.push(
        error instanceof Error ? error : new Error(String(error))
      );
      // Continue processing even if a task fails
    } finally {
      this.activeWorkers--;
      this.processQueue(); // Start next task if available

      // Check if all work is done
      if (this.activeWorkers === 0 && this.queue.length === 0) {
        this.resolveCompletion?.();
      }
    }
  }

  /**
   * Get any errors that occurred during task execution.
   */
  getErrors(): Error[] {
    return this.errors;
  }

  /**
   * Get current status of the pool.
   */
  getStatus() {
    return {
      activeWorkers: this.activeWorkers,
      queuedTasks: this.queue.length,
      completedTasks: this.results.length,
      errors: this.errors.length,
    };
  }
}
