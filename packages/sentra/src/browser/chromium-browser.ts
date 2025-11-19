import type { Browser as PuppeteerBrowser } from 'puppeteer-core';
import type { Browser, BrowserContext, ContextOptions } from '../types/browser.js';
import { ChromiumContext } from './chromium-context.js';

export class ChromiumBrowser implements Browser {
  constructor(
    private puppeteerBrowser: PuppeteerBrowser,
    private defaultViewport?: { width: number; height: number }
  ) {}

  async newContext(options?: ContextOptions): Promise<BrowserContext> {
    // Use the default browser context
    const context = this.puppeteerBrowser.defaultBrowserContext();
    return new ChromiumContext(
      context,
      {
        ...options,
        viewport: options?.viewport || this.defaultViewport,
      },
      true // isDefault = true
    );
  }

  async close(): Promise<void> {
    await this.puppeteerBrowser.close();
  }

  isConnected(): boolean {
    return this.puppeteerBrowser.connected;
  }
}
