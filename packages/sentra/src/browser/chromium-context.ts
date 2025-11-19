import type { BrowserContext as PuppeteerBrowserContext } from 'puppeteer-core';
import type { BrowserContext, ContextOptions, Page } from '../types/browser.js';
import { ChromiumPage } from './chromium-page.js';

export class ChromiumContext implements BrowserContext {
  private _pages: ChromiumPage[] = [];

  constructor(
    private puppeteerContext: PuppeteerBrowserContext,
    private options?: ContextOptions,
    private isDefault: boolean = false
  ) {}

  async newPage(): Promise<Page> {
    const puppeteerPage = await this.puppeteerContext.newPage();

    // Set viewport if specified
    if (this.options?.viewport) {
      await puppeteerPage.setViewport(this.options.viewport);
    }

    // Set user agent if specified
    if (this.options?.userAgent) {
      await puppeteerPage.setUserAgent(this.options.userAgent);
    }

    // Set extra HTTP headers if specified
    if (this.options?.extraHTTPHeaders) {
      await puppeteerPage.setExtraHTTPHeaders(this.options.extraHTTPHeaders);
    }

    const page = new ChromiumPage(puppeteerPage, this.options?.baseURL);
    this._pages.push(page);
    return page;
  }

  async close(): Promise<void> {
    // Don't close the default browser context, just close all pages
    if (this.isDefault) {
      for (const page of this._pages) {
        if (!page.isClosed()) {
          await page.close();
        }
      }
    } else {
      await this.puppeteerContext.close();
    }
  }

  pages(): Page[] {
    return this._pages;
  }
}
