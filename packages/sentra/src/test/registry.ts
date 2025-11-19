import type { Test, TestSuite, TestFn, HookFn, HookType } from '../types/test.js';

export class TestRegistry {
  private currentSuite: TestSuite;
  private suiteStack: TestSuite[] = [];

  constructor() {
    this.currentSuite = this.createEmptySuite('root');
  }

  registerTest(name: string, fn: TestFn, options: { skip?: boolean; only?: boolean } = {}): void {
    console.log('[DEBUG] Registering test:', name);
    this.currentSuite.tests.push({
      name,
      fn,
      skip: options.skip || false,
      only: options.only || false,
    });
  }

  registerHook(type: HookType, fn: HookFn): void {
    this.currentSuite[type].push(fn);
  }

  describe(name: string, suiteFn: () => void): void {
    const suite = this.createEmptySuite(name);

    // Push current suite to stack
    this.suiteStack.push(this.currentSuite);
    this.currentSuite.suites.push(suite);

    // Make the new suite current
    this.currentSuite = suite;

    // Execute the suite function to register tests
    suiteFn();

    // Pop back to parent suite
    this.currentSuite = this.suiteStack.pop()!;
  }

  getSuite(): TestSuite {
    console.log('[DEBUG] getSuite() called, current tests count:', this.currentSuite.tests.length);
    return this.currentSuite;
  }

  reset(): void {
    console.log('[DEBUG] Registry reset() called');
    console.trace('[DEBUG] Reset stack trace');
    this.currentSuite = this.createEmptySuite('root');
    this.suiteStack = [];
  }

  private createEmptySuite(name: string): TestSuite {
    return {
      name,
      tests: [],
      suites: [],
      beforeAll: [],
      afterAll: [],
      beforeEach: [],
      afterEach: [],
    };
  }
}

// Global registry instance (used for sequential execution and by test API)
export const globalRegistry = new TestRegistry();

// Registry context for parallel execution
// Maps async context ID to registry instance to provide isolation
let currentContextRegistry: TestRegistry | null = null;

/**
 * Set the active registry for the current execution context.
 * Used by TestLoader to provide registry isolation during parallel execution.
 */
export function setContextRegistry(registry: TestRegistry | null): void {
  currentContextRegistry = registry;
}

/**
 * Get the active registry for the current execution context.
 * Falls back to globalRegistry if no context registry is set.
 */
export function getActiveRegistry(): TestRegistry {
  return currentContextRegistry || globalRegistry;
}
