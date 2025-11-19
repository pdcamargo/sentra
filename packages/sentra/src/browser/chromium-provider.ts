import puppeteer from 'puppeteer-core';
import type {
  BrowserProvider,
  Browser,
  BrowserContext,
  LaunchOptions,
  ConnectOptions,
  ContextOptions,
} from '../types/browser.js';
import { ChromiumBrowser } from './chromium-browser.js';

export class ChromiumProvider implements BrowserProvider {
  async launch(options: LaunchOptions): Promise<Browser> {
    const browser = await puppeteer.launch({
      headless: options.headless ?? false,
      executablePath: options.executablePath || this.findChromePath(),
      args: options.args || [],
      defaultViewport: options.viewport ? {
        width: options.viewport.width,
        height: options.viewport.height,
      } : null,
      ...options,
    });

    return new ChromiumBrowser(browser, options.viewport);
  }

  async connect(options: ConnectOptions): Promise<Browser> {
    const browser = await puppeteer.connect({
      browserWSEndpoint: options.browserWSEndpoint,
      browserURL: options.browserURL,
    });

    return new ChromiumBrowser(browser);
  }

  private findChromePath(): string {
    // Try common Chrome locations
    const platform = process.platform;

    if (platform === 'darwin') {
      return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    } else if (platform === 'win32') {
      return 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    } else {
      // Linux
      return '/usr/bin/google-chrome';
    }
  }
}
