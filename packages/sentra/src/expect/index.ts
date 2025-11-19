import { Assertion, LocatorAssertion } from './matchers.js';
import type { Locator } from '../types/browser.js';

// Type guard to check if value is a Locator
function isLocator(value: any): value is Locator {
  return (
    value &&
    typeof value === 'object' &&
    'click' in value &&
    'type' in value &&
    'isVisible' in value &&
    'waitFor' in value
  );
}

export function expect(actual: Locator): LocatorAssertion;
export function expect<T>(actual: T): Assertion<T>;
export function expect<T>(actual: T | Locator): Assertion<T> | LocatorAssertion {
  if (isLocator(actual)) {
    return new LocatorAssertion(actual);
  }

  return new Assertion(actual);
}

export * from './matchers.js';
