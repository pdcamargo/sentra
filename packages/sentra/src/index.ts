// Public API exports
export { test } from './test/api.js';
export { expect } from './expect/index.js';
export { defineConfig } from './config/index.js';

// Type exports
export type {
  Page,
  Locator,
  Browser,
  BrowserContext,
  GotoOptions,
  ClickOptions,
  WaitOptions,
} from './types/browser.js';

export type {
  Config,
} from './types/config.js';

export type {
  TestFixtures,
  TestFn,
  HookFn,
} from './types/test.js';
