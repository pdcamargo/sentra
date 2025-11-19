/**
 * Instrumented assertion matchers that emit events
 */

import type { Locator } from "../types/browser.js";
import { LocatorAssertion } from "./matchers.js";
import type { TestEventAggregator } from "../events/aggregator.js";
import {
  generateAssertionId,
  generateCommandId,
  serializeError,
} from "../events/utils.js";
import { serializeElement } from "../events/serializers.js";
import type { ElementHandle } from "puppeteer-core";

export class InstrumentedLocatorAssertion extends LocatorAssertion {
  constructor(
    locator: Locator,
    isNot: boolean = false,
    timeout: number = 5000,
    private eventAggregator?: TestEventAggregator,
    private testId?: string,
    private locatorDescription?: string,
  ) {
    super(locator, isNot, timeout);
  }

  get not(): InstrumentedLocatorAssertion {
    return new InstrumentedLocatorAssertion(
      (this as any).locator,
      !(this as any).isNot,
      (this as any).timeout,
      this.eventAggregator,
      this.testId,
      this.locatorDescription,
    );
  }

  private async emitAssertion<T>(
    matcher: string,
    expected: any,
    action: () => Promise<T>,
    getActual?: () => Promise<any>,
  ): Promise<T> {
    if (!this.eventAggregator || !this.testId) {
      return action();
    }

    const assertionId = generateAssertionId();
    const startTime = Date.now();
    const isNot = (this as any).isNot || false;

    this.eventAggregator.emitEvent({
      id: generateCommandId(),
      type: "assertion:start",
      testId: this.testId,
      assertionId,
      matcher,
      target: this.locatorDescription || "unknown",
      expected,
      negated: isNot,
      timestamp: startTime,
    });

    try {
      const result = await action();

      // Capture actual value on success
      let actual: any;
      if (getActual) {
        try {
          actual = await getActual();
        } catch {
          // If we can't get actual value, it's okay
        }
      }

      this.eventAggregator.emitEvent({
        id: generateCommandId(),
        type: "assertion:end",
        testId: this.testId,
        assertionId,
        passed: true,
        actual,
        duration: Date.now() - startTime,
        timestamp: Date.now(),
      });

      return result;
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error(String(error));

      // Capture actual value on failure
      let actual: any;
      if (getActual) {
        try {
          actual = await getActual();
        } catch {
          // If we can't get actual value, it's okay
        }
      }

      this.eventAggregator.emitEvent({
        id: generateCommandId(),
        type: "assertion:end",
        testId: this.testId,
        assertionId,
        passed: false,
        actual,
        reason: errorObj.message,
        duration: Date.now() - startTime,
        error: serializeError(errorObj),
        timestamp: Date.now(),
      });

      throw error;
    }
  }

  async toBeVisible(): Promise<void> {
    return this.emitAssertion("toBeVisible", true, () => super.toBeVisible());
  }

  async toBeHidden(): Promise<void> {
    return this.emitAssertion("toBeHidden", true, () => super.toBeHidden());
  }

  async toBeEnabled(): Promise<void> {
    return this.emitAssertion("toBeEnabled", true, () => super.toBeEnabled());
  }

  async toBeDisabled(): Promise<void> {
    return this.emitAssertion("toBeDisabled", true, () => super.toBeDisabled());
  }

  async toBeChecked(): Promise<void> {
    return this.emitAssertion("toBeChecked", true, () => super.toBeChecked());
  }

  async toHaveText(text: string | RegExp): Promise<void> {
    return this.emitAssertion("toHaveText", text, () =>
      super.toHaveText(text),
    );
  }

  async toHaveValue(value: string): Promise<void> {
    return this.emitAssertion("toHaveValue", value, () =>
      super.toHaveValue(value),
    );
  }

  async toHaveAttribute(name: string, value?: string): Promise<void> {
    return this.emitAssertion("toHaveAttribute", { name, value }, () =>
      super.toHaveAttribute(name, value),
    );
  }

  async toHaveCount(count: number): Promise<void> {
    return this.emitAssertion("toHaveCount", count, () =>
      super.toHaveCount(count),
    );
  }

  async toExistInDom(): Promise<void> {
    return this.emitAssertion("toExistInDom", true, () =>
      super.toExistInDom(),
    );
  }
}
