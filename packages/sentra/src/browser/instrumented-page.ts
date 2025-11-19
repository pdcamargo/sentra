/**
 * Instrumented ChromiumPage that emits events for all actions
 */

import type { Page as PuppeteerPage } from "puppeteer-core";
import type {
  Page,
  Locator,
  GotoOptions,
  ReloadOptions,
  ClickOptions,
  WaitOptions,
  LoadState,
} from "../types/browser.js";
import { ChromiumPage } from "./chromium-page.js";
import { InstrumentedChromiumLocator } from "../locator/instrumented-locator.js";
import type { TestEventAggregator } from "../events/aggregator.js";
import { generateCommandId, serializeError } from "../events/utils.js";
import { serializeReturnValue } from "../events/serializers.js";

export class InstrumentedChromiumPage extends ChromiumPage implements Page {
  constructor(
    puppeteerPage: PuppeteerPage,
    baseURL: string | undefined,
    private eventAggregator: TestEventAggregator | undefined,
    private testId: string | undefined,
  ) {
    super(puppeteerPage, baseURL);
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

    this.eventAggregator.emitEvent({
      id: generateCommandId(),
      type: "command:start",
      testId: this.testId,
      commandId,
      command,
      args,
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

  // Override navigation methods
  async goTo(url: string, options?: GotoOptions): Promise<void> {
    return this.emitCommand("goTo", [url, options], () =>
      super.goTo(url, options),
    );
  }

  async reload(options?: ReloadOptions): Promise<void> {
    return this.emitCommand("reload", [options], () => super.reload(options));
  }

  async goBack(): Promise<void> {
    return this.emitCommand("goBack", [], () => super.goBack());
  }

  async goForward(): Promise<void> {
    return this.emitCommand("goForward", [], () => super.goForward());
  }

  // Override locator methods to return instrumented locators
  getByText(text: string | RegExp): Locator {
    const locator = super.getByText(text);
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      `getByText(${text instanceof RegExp ? text.source : JSON.stringify(text)})`,
    );
  }

  getByLabel(label: string): Locator {
    const locator = super.getByLabel(label);
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      `getByLabel(${JSON.stringify(label)})`,
    );
  }

  getByRole(role: string, options?: { name?: string }): Locator {
    const locator = super.getByRole(role, options);
    const description = options?.name
      ? `getByRole(${JSON.stringify(role)}, { name: ${JSON.stringify(options.name)} })`
      : `getByRole(${JSON.stringify(role)})`;
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      description,
    );
  }

  getByTestId(testId: string): Locator {
    const locator = super.getByTestId(testId);
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      `getByTestId(${JSON.stringify(testId)})`,
    );
  }

  getByPlaceholder(placeholder: string): Locator {
    const locator = super.getByPlaceholder(placeholder);
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      `getByPlaceholder(${JSON.stringify(placeholder)})`,
    );
  }

  locator(selector: string): Locator {
    const locator = super.locator(selector);
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      `locator(${JSON.stringify(selector)})`,
    );
  }

  query(selector: string): Locator {
    const locator = super.query(selector);
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      `query(${JSON.stringify(selector)})`,
    );
  }

  queryAll(selector: string): Locator {
    const locator = super.queryAll(selector);
    return new InstrumentedChromiumLocator(
      locator,
      this.eventAggregator,
      this.testId,
      `queryAll(${JSON.stringify(selector)})`,
    );
  }

  // Override action methods
  async click(selector: string, options?: ClickOptions): Promise<void> {
    return this.emitCommand("click", [selector, options], () =>
      super.click(selector, options),
    );
  }

  async evaluate<T>(script: string | Function, arg?: any): Promise<T> {
    return this.emitCommand(
      "evaluate",
      [
        typeof script === "function" ? script.toString() : script,
        arg,
      ],
      () => super.evaluate(script, arg),
    );
  }

  async delay(ms: number): Promise<void> {
    return this.emitCommand("delay", [ms], () => super.delay(ms));
  }

  // Override waiting methods
  async waitForSelector(selector: string, options?: WaitOptions): Promise<void> {
    return this.emitCommand("waitForSelector", [selector, options], () =>
      super.waitForSelector(selector, options),
    );
  }

  async waitForURL(url: string | RegExp): Promise<void> {
    return this.emitCommand(
      "waitForURL",
      [url instanceof RegExp ? url.source : url],
      () => super.waitForURL(url),
    );
  }

  async waitForLoadState(state?: LoadState): Promise<void> {
    return this.emitCommand("waitForLoadState", [state], () =>
      super.waitForLoadState(state),
    );
  }
}
