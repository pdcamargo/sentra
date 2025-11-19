import type { Page as PuppeteerPage } from 'puppeteer-core';
import type {
  Page,
  Locator,
  GotoOptions,
  ReloadOptions,
  ClickOptions,
  WaitOptions,
  LoadState,
} from '../types/browser.js';
import { ChromiumLocator } from '../locator/locator.js';

export class ChromiumPage implements Page {
  private actionQueue: Promise<any> = Promise.resolve();

  constructor(
    private puppeteerPage: PuppeteerPage,
    private baseURL?: string
  ) {}

  // Navigation
  async goTo(url: string, options?: GotoOptions): Promise<void> {
    return this.enqueue(async () => {
      const fullUrl = this.resolveURL(url);
      const waitUntil = options?.waitUntil || 'load';

      console.log('[DEBUG] goTo() called with url:', url);
      console.log('[DEBUG] Resolved to fullUrl:', fullUrl);
      console.log('[DEBUG] Current URL before navigation:', this.puppeteerPage.url());

      await this.puppeteerPage.goto(fullUrl, {
        timeout: options?.timeout,
        waitUntil: Array.isArray(waitUntil) ? waitUntil : [waitUntil],
      });

      console.log('[DEBUG] Navigation completed. Current URL:', this.puppeteerPage.url());
    });
  }

  async reload(options?: ReloadOptions): Promise<void> {
    return this.enqueue(async () => {
      const waitUntil = options?.waitUntil || 'load';

      await this.puppeteerPage.reload({
        timeout: options?.timeout,
        waitUntil: Array.isArray(waitUntil) ? waitUntil : [waitUntil],
      });
    });
  }

  async goBack(): Promise<void> {
    return this.enqueue(async () => {
      await this.puppeteerPage.goBack();
    });
  }

  async goForward(): Promise<void> {
    return this.enqueue(async () => {
      await this.puppeteerPage.goForward();
    });
  }

  // Locators
  getByText(text: string | RegExp): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'text',
      value: text,
    });
  }

  getByLabel(label: string): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'label',
      value: label,
    });
  }

  getByRole(role: string, options?: { name?: string }): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'role',
      value: role,
      options,
    });
  }

  getByTestId(testId: string): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'testId',
      value: testId,
    });
  }

  getByPlaceholder(placeholder: string): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'placeholder',
      value: placeholder,
    });
  }

  locator(selector: string): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'css',
      value: selector,
    });
  }

  query(selector: string): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'css',
      value: selector,
    });
  }

  queryAll(selector: string): Locator {
    return new ChromiumLocator(this.puppeteerPage, {
      type: 'css',
      value: selector,
    });
  }

  // Direct actions
  async click(selector: string, options?: ClickOptions): Promise<void> {
    return this.enqueue(async () => {
      await this.puppeteerPage.click(selector, {
        button: options?.button,
        clickCount: options?.clickCount,
        delay: options?.delay,
      });
    });
  }

  // Evaluation
  async evaluate<T>(script: string | Function, arg?: any): Promise<T> {
    return this.enqueue(async () => {
      if (typeof script === 'function') {
        return await this.puppeteerPage.evaluate(script, arg);
      } else {
        return await this.puppeteerPage.evaluate(script);
      }
    });
  }

  // Utilities
  async delay(ms: number): Promise<void> {
    return this.enqueue(async () => {
      await new Promise(resolve => setTimeout(resolve, ms));
    });
  }

  // Waiting
  async waitForSelector(selector: string, options?: WaitOptions): Promise<void> {
    return this.enqueue(async () => {
      await this.puppeteerPage.waitForSelector(selector, {
        timeout: options?.timeout,
        visible: options?.state === 'visible',
        hidden: options?.state === 'hidden',
      });
    });
  }

  async waitForURL(url: string | RegExp): Promise<void> {
    return this.enqueue(async () => {
      await this.puppeteerPage.waitForFunction(
        (expectedUrl: string | RegExp) => {
          if (typeof expectedUrl === 'string') {
            return window.location.href.includes(expectedUrl);
          } else {
            return expectedUrl.test(window.location.href);
          }
        },
        {},
        url
      );
    });
  }

  async waitForLoadState(state?: LoadState): Promise<void> {
    return this.enqueue(async () => {
      const loadState = state || 'load';

      switch (loadState) {
        case 'load':
          await this.puppeteerPage.waitForNavigation({ waitUntil: 'load' });
          break;
        case 'domcontentloaded':
          await this.puppeteerPage.waitForNavigation({ waitUntil: 'domcontentloaded' });
          break;
        case 'networkidle':
          await this.puppeteerPage.waitForNavigation({ waitUntil: 'networkidle0' });
          break;
      }
    });
  }

  // Properties
  url(): string {
    return this.puppeteerPage.url();
  }

  async title(): Promise<string> {
    return this.puppeteerPage.title();
  }

  async content(): Promise<string> {
    return this.puppeteerPage.content();
  }

  // Lifecycle
  async close(): Promise<void> {
    await this.puppeteerPage.close();
  }

  isClosed(): boolean {
    return this.puppeteerPage.isClosed();
  }

  // Helper methods
  private enqueue<T>(action: () => Promise<T>): Promise<T> {
    const promise = this.actionQueue.then(
      () => action(),
      () => action() // Run even if previous action failed
    );

    this.actionQueue = promise.catch(() => {}); // Prevent unhandled rejections

    return promise;
  }

  private resolveURL(url: string): string {
    // If URL is absolute, return as is
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    // If baseURL is set, resolve relative URL
    if (this.baseURL) {
      const base = this.baseURL.endsWith('/') ? this.baseURL : `${this.baseURL}/`;
      const path = url.startsWith('/') ? url.slice(1) : url;
      return `${base}${path}`;
    }

    // Return as is (might fail if not absolute)
    return url;
  }
}
