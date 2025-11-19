import type { Page, BrowserContext, Browser } from './browser.js';
import type { Locator } from './browser.js';
import type { Assertion } from '../expect/matchers.js';
import type { InstrumentedLocatorAssertion } from '../expect/instrumented-matchers.js';

export type ExpectFunction = {
  (actual: Locator): InstrumentedLocatorAssertion;
  <T>(actual: T): Assertion<T>;
};

export interface TestFixtures {
  page: Page;
  context: BrowserContext;
  browser: Browser;
  expect: ExpectFunction;
}

export type TestFn = (fixtures: TestFixtures) => Promise<void> | void;
export type HookFn = (fixtures?: Partial<TestFixtures>) => Promise<void> | void;

export interface Test {
  name: string;
  fn: TestFn;
  skip: boolean;
  only: boolean;
  timeout?: number;
}

export interface TestSuite {
  name: string;
  tests: Test[];
  suites: TestSuite[];
  beforeAll: HookFn[];
  afterAll: HookFn[];
  beforeEach: HookFn[];
  afterEach: HookFn[];
}

export interface TestResult {
  name: string;
  status: 'passed' | 'failed' | 'skipped' | 'timeout';
  duration: number;
  error?: Error;
  retry: number;
}

export interface SuiteResult {
  name: string;
  tests: TestResult[];
  suites: SuiteResult[];
  duration: number;
}

export type HookType = 'beforeAll' | 'afterAll' | 'beforeEach' | 'afterEach';
