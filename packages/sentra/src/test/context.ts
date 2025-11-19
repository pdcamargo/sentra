/**
 * Test execution context for tracking events
 */

import type { TestEventAggregator } from "../events/aggregator.js";
import type { Locator } from "../types/browser.js";
import { Assertion } from "../expect/matchers.js";
import { InstrumentedLocatorAssertion } from "../expect/instrumented-matchers.js";

/**
 * Test context holds runtime information for a single test
 */
export class TestContext {
  constructor(
    public readonly testId: string,
    public readonly eventAggregator: TestEventAggregator,
    public readonly locatorDescription?: string,
  ) {}

  /**
   * Create a context-aware expect function
   */
  createExpect() {
    const context = this;

    function isLocator(value: any): value is Locator {
      return (
        value &&
        typeof value === "object" &&
        "click" in value &&
        "type" in value &&
        "isVisible" in value &&
        "waitFor" in value
      );
    }

    function expect(actual: Locator): InstrumentedLocatorAssertion;
    function expect<T>(actual: T): Assertion<T>;
    function expect<T>(
      actual: T | Locator,
    ): Assertion<T> | InstrumentedLocatorAssertion {
      if (isLocator(actual)) {
        // Get the description from the instrumented locator if available
        let description = context.locatorDescription;
        if ((actual as any).description) {
          description = (actual as any).description;
        }

        return new InstrumentedLocatorAssertion(
          actual,
          false,
          5000,
          context.eventAggregator,
          context.testId,
          description,
        );
      }

      return new Assertion(actual);
    }

    return expect;
  }
}

/**
 * Global test context stack for managing nested tests
 */
class TestContextStack {
  private stack: TestContext[] = [];

  push(context: TestContext): void {
    this.stack.push(context);
  }

  pop(): TestContext | undefined {
    return this.stack.pop();
  }

  current(): TestContext | undefined {
    return this.stack[this.stack.length - 1];
  }
}

export const testContextStack = new TestContextStack();
