/**
 * Instrumented Locator wrapper that emits events for all actions
 */

import type {
  Locator,
  ClickOptions,
  TypeOptions,
  WaitForOptions,
} from "../types/browser.js";
import type { TestEventAggregator } from "../events/aggregator.js";
import { generateCommandId, serializeError } from "../events/utils.js";
import { serializeReturnValue } from "../events/serializers.js";

export class InstrumentedChromiumLocator implements Locator {
  private parentCommandId?: string;
  private chainDepth: number = 0;

  constructor(
    private wrappedLocator: Locator,
    private eventAggregator: TestEventAggregator | undefined,
    private testId: string | undefined,
    private description: string,
    parentCommandId?: string,
    chainDepth: number = 0,
  ) {
    this.parentCommandId = parentCommandId;
    this.chainDepth = chainDepth;
  }

  private async emitCommand<T>(
    command: string,
    args: any[],
    action: () => Promise<T>,
  ): Promise<T> {
    if (!this.eventAggregator || !this.testId) {
      return action();
    }

    const commandId = generateCommandId();
    const startTime = Date.now();

    // Try to capture the target element(s) before executing the command
    let targetElements;
    try {
      // Use getAllElements() from the wrapped locator if available
      const wrappedAny = this.wrappedLocator as any;
      if (wrappedAny.getAllElements) {
        const elements = await wrappedAny.getAllElements();
        console.log(`[CAPTURE] Command: ${command}, Elements found: ${elements?.length || 0}`);
        if (elements && elements.length > 0) {
          const { serializeElement, serializeElementArray } = await import("../events/serializers.js");
          if (elements.length === 1) {
            targetElements = await serializeElement(elements[0] as any);
            console.log(`[CAPTURE] Serialized single element:`, targetElements);
          } else {
            targetElements = await serializeElementArray(elements as any);
            console.log(`[CAPTURE] Serialized ${elements.length} elements`);
          }
        }
      }
    } catch (e) {
      console.log(`[CAPTURE] Error capturing elements for ${command}:`, e);
      // Element might not exist yet or locator might be invalid, that's okay
    }

    this.eventAggregator.emitEvent({
      id: generateCommandId(),
      type: "command:start",
      testId: this.testId,
      commandId,
      command,
      target: this.description,
      args,
      parentCommandId: this.parentCommandId,
      chainDepth: this.chainDepth,
      targetElements,
      timestamp: startTime,
    });

    try {
      const result = await action();

      // Serialize the return value for UI display
      const serializedResult = await serializeReturnValue(result);

      this.eventAggregator.emitEvent({
        id: generateCommandId(),
        type: "command:end",
        testId: this.testId,
        commandId,
        duration: Date.now() - startTime,
        result: serializedResult,
        timestamp: Date.now(),
      });

      return result;
    } catch (error) {
      this.eventAggregator.emitEvent({
        id: generateCommandId(),
        type: "command:end",
        testId: this.testId,
        commandId,
        duration: Date.now() - startTime,
        error: serializeError(error),
        timestamp: Date.now(),
      });
      throw error;
    }
  }

  // Add public getter for description
  get locatorDescription(): string {
    return this.description;
  }

  // Refinement methods - return new instrumented locators
  filter(options: { hasText?: string | RegExp }): Locator {
    const filtered = this.wrappedLocator.filter(options);
    const newDescription = `${this.description}.filter(${JSON.stringify(options)})`;
    return new InstrumentedChromiumLocator(
      filtered,
      this.eventAggregator,
      this.testId,
      newDescription,
    );
  }

  first(): Locator {
    const first = this.wrappedLocator.first();
    return new InstrumentedChromiumLocator(
      first,
      this.eventAggregator,
      this.testId,
      `${this.description}.first()`,
    );
  }

  last(): Locator {
    const last = this.wrappedLocator.last();
    return new InstrumentedChromiumLocator(
      last,
      this.eventAggregator,
      this.testId,
      `${this.description}.last()`,
    );
  }

  nth(index: number): Locator {
    const nth = this.wrappedLocator.nth(index);
    return new InstrumentedChromiumLocator(
      nth,
      this.eventAggregator,
      this.testId,
      `${this.description}.nth(${index})`,
    );
  }

  at(index: number): Locator {
    const at = this.wrappedLocator.at(index);
    return new InstrumentedChromiumLocator(
      at,
      this.eventAggregator,
      this.testId,
      `${this.description}.at(${index})`,
    );
  }

  // Action methods - emit events
  async click(options?: ClickOptions): Promise<void> {
    return this.emitCommand("click", [options], () =>
      this.wrappedLocator.click(options),
    );
  }

  async dblclick(): Promise<void> {
    return this.emitCommand("dblclick", [], () =>
      this.wrappedLocator.dblclick(),
    );
  }

  async press(key: string): Promise<void> {
    return this.emitCommand("press", [key], () =>
      this.wrappedLocator.press(key),
    );
  }

  async type(text: string, options?: TypeOptions): Promise<void> {
    return this.emitCommand("type", [text, options], () =>
      this.wrappedLocator.type(text, options),
    );
  }

  async check(): Promise<void> {
    return this.emitCommand("check", [], () => this.wrappedLocator.check());
  }

  async uncheck(): Promise<void> {
    return this.emitCommand("uncheck", [], () => this.wrappedLocator.uncheck());
  }

  async hover(): Promise<void> {
    return this.emitCommand("hover", [], () => this.wrappedLocator.hover());
  }

  async focus(): Promise<void> {
    return this.emitCommand("focus", [], () => this.wrappedLocator.focus());
  }

  async submit(): Promise<void> {
    return this.emitCommand("submit", [], () => this.wrappedLocator.submit());
  }

  // Property methods - emit events
  async textContent(): Promise<string | null> {
    return this.emitCommand("textContent", [], () =>
      this.wrappedLocator.textContent(),
    );
  }

  async innerText(): Promise<string> {
    return this.emitCommand("innerText", [], () =>
      this.wrappedLocator.innerText(),
    );
  }

  async innerHTML(): Promise<string> {
    return this.emitCommand("innerHTML", [], () =>
      this.wrappedLocator.innerHTML(),
    );
  }

  async getAttribute(name: string): Promise<string | null> {
    return this.emitCommand("getAttribute", [name], () =>
      this.wrappedLocator.getAttribute(name),
    );
  }

  async isVisible(): Promise<boolean> {
    return this.emitCommand("isVisible", [], () =>
      this.wrappedLocator.isVisible(),
    );
  }

  async isEnabled(): Promise<boolean> {
    return this.emitCommand("isEnabled", [], () =>
      this.wrappedLocator.isEnabled(),
    );
  }

  async isChecked(): Promise<boolean> {
    return this.emitCommand("isChecked", [], () =>
      this.wrappedLocator.isChecked(),
    );
  }

  async waitFor(options?: WaitForOptions): Promise<void> {
    return this.emitCommand("waitFor", [options], () =>
      this.wrappedLocator.waitFor(options),
    );
  }

  async count(): Promise<number> {
    return this.emitCommand("count", [], () => this.wrappedLocator.count());
  }
}
