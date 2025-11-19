import { getActiveRegistry } from './registry.js';
import type { TestFn, HookFn } from '../types/test.js';

export interface TestFunction {
  (name: string, fn: TestFn): void;
  skip(name: string, fn: TestFn): void;
  only(name: string, fn: TestFn): void;
  describe(name: string, suiteFn: () => void): void;
  beforeAll(fn: HookFn): void;
  afterAll(fn: HookFn): void;
  beforeEach(fn: HookFn): void;
  afterEach(fn: HookFn): void;
}

const test: TestFunction = Object.assign(
  (name: string, fn: TestFn) => {
    getActiveRegistry().registerTest(name, fn);
  },
  {
    skip: (name: string, fn: TestFn) => {
      getActiveRegistry().registerTest(name, fn, { skip: true });
    },

    only: (name: string, fn: TestFn) => {
      getActiveRegistry().registerTest(name, fn, { only: true });
    },

    describe: (name: string, suiteFn: () => void) => {
      getActiveRegistry().describe(name, suiteFn);
    },

    beforeAll: (fn: HookFn) => {
      getActiveRegistry().registerHook('beforeAll', fn);
    },

    afterAll: (fn: HookFn) => {
      getActiveRegistry().registerHook('afterAll', fn);
    },

    beforeEach: (fn: HookFn) => {
      getActiveRegistry().registerHook('beforeEach', fn);
    },

    afterEach: (fn: HookFn) => {
      getActiveRegistry().registerHook('afterEach', fn);
    },
  }
);

export { test };
