import type { Locator } from '../types/browser.js';

export class Assertion<T> {
  constructor(
    private actual: T,
    private isNot: boolean = false
  ) {}

  get not(): Assertion<T> {
    return new Assertion(this.actual, !this.isNot);
  }

  toBe(expected: T): void {
    const pass = Object.is(this.actual, expected);
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to be ${this.format(expected)}`,
      `Expected ${this.format(this.actual)} not to be ${this.format(expected)}`
    );
  }

  toEqual(expected: T): void {
    const pass = this.deepEqual(this.actual, expected);
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to equal ${this.format(expected)}`,
      `Expected ${this.format(this.actual)} not to equal ${this.format(expected)}`
    );
  }

  toContain(item: any): void {
    let pass = false;

    if (typeof this.actual === 'string') {
      pass = this.actual.includes(item);
    } else if (Array.isArray(this.actual)) {
      pass = this.actual.includes(item);
    }

    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to contain ${this.format(item)}`,
      `Expected ${this.format(this.actual)} not to contain ${this.format(item)}`
    );
  }

  toBeTruthy(): void {
    const pass = Boolean(this.actual);
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to be truthy`,
      `Expected ${this.format(this.actual)} not to be truthy`
    );
  }

  toBeFalsy(): void {
    const pass = !Boolean(this.actual);
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to be falsy`,
      `Expected ${this.format(this.actual)} not to be falsy`
    );
  }

  toBeNull(): void {
    const pass = this.actual === null;
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to be null`,
      `Expected ${this.format(this.actual)} not to be null`
    );
  }

  toBeUndefined(): void {
    const pass = this.actual === undefined;
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to be undefined`,
      `Expected ${this.format(this.actual)} not to be undefined`
    );
  }

  toBeGreaterThan(expected: any): void {
    const pass = (this.actual as any) > expected;
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to be greater than ${this.format(expected)}`,
      `Expected ${this.format(this.actual)} not to be greater than ${this.format(expected)}`
    );
  }

  toBeLessThan(expected: any): void {
    const pass = (this.actual as any) < expected;
    this.assert(
      pass,
      `Expected ${this.format(this.actual)} to be less than ${this.format(expected)}`,
      `Expected ${this.format(this.actual)} not to be less than ${this.format(expected)}`
    );
  }

  private assert(pass: boolean, message: string, notMessage: string): void {
    const shouldPass = this.isNot ? !pass : pass;

    if (!shouldPass) {
      throw new Error(this.isNot ? notMessage : message);
    }
  }

  private deepEqual(a: any, b: any): boolean {
    if (Object.is(a, b)) return true;

    if (a && b && typeof a === 'object' && typeof b === 'object') {
      if (a.constructor !== b.constructor) return false;

      if (Array.isArray(a)) {
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
          if (!this.deepEqual(a[i], b[i])) return false;
        }
        return true;
      }

      const keysA = Object.keys(a);
      const keysB = Object.keys(b);

      if (keysA.length !== keysB.length) return false;

      for (const key of keysA) {
        if (!keysB.includes(key)) return false;
        if (!this.deepEqual(a[key], b[key])) return false;
      }

      return true;
    }

    return false;
  }

  private format(value: any): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'function') return value.name || 'anonymous function';

    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
}

export class LocatorAssertion {
  constructor(
    private locator: Locator,
    private isNot: boolean = false,
    private timeout: number = 5000
  ) {}

  get not(): LocatorAssertion {
    return new LocatorAssertion(this.locator, !this.isNot, this.timeout);
  }

  async toBeVisible(): Promise<void> {
    console.log('[DEBUG] toBeVisible() called, isNot:', this.isNot);
    await this.waitForCondition(
      async () => {
        const visible = await this.locator.isVisible();
        console.log('[DEBUG] isVisible check returned:', visible);
        return visible;
      },
      'to be visible',
      'not to be visible'
    );
    console.log('[DEBUG] toBeVisible() assertion passed');
  }

  async toBeHidden(): Promise<void> {
    await this.waitForCondition(
      async () => !(await this.locator.isVisible()),
      'to be hidden',
      'not to be hidden'
    );
  }

  async toBeEnabled(): Promise<void> {
    await this.waitForCondition(
      async () => await this.locator.isEnabled(),
      'to be enabled',
      'not to be enabled'
    );
  }

  async toBeDisabled(): Promise<void> {
    await this.waitForCondition(
      async () => !(await this.locator.isEnabled()),
      'to be disabled',
      'not to be disabled'
    );
  }

  async toBeChecked(): Promise<void> {
    await this.waitForCondition(
      async () => await this.locator.isChecked(),
      'to be checked',
      'not to be checked'
    );
  }

  async toHaveText(text: string | RegExp): Promise<void> {
    await this.waitForCondition(
      async () => {
        const actualText = await this.locator.textContent();
        if (actualText === null) return false;

        if (typeof text === 'string') {
          return actualText.includes(text);
        } else {
          return text.test(actualText);
        }
      },
      `to have text "${text}"`,
      `not to have text "${text}"`
    );
  }

  async toHaveValue(value: string): Promise<void> {
    await this.waitForCondition(
      async () => {
        const actualValue = await this.locator.getAttribute('value');
        return actualValue === value;
      },
      `to have value "${value}"`,
      `not to have value "${value}"`
    );
  }

  async toHaveAttribute(name: string, value?: string): Promise<void> {
    await this.waitForCondition(
      async () => {
        const actualValue = await this.locator.getAttribute(name);
        if (value === undefined) {
          return actualValue !== null;
        }
        return actualValue === value;
      },
      value !== undefined
        ? `to have attribute "${name}" with value "${value}"`
        : `to have attribute "${name}"`,
      value !== undefined
        ? `not to have attribute "${name}" with value "${value}"`
        : `not to have attribute "${name}"`
    );
  }

  async toHaveCount(count: number): Promise<void> {
    await this.waitForCondition(
      async () => {
        const actualCount = await this.locator.count();
        return actualCount === count;
      },
      `to have count ${count}`,
      `not to have count ${count}`
    );
  }

  async toExistInDom(): Promise<void> {
    await this.waitForCondition(
      async () => {
        const count = await this.locator.count();
        return count > 0;
      },
      'to exist in DOM',
      'not to exist in DOM'
    );
  }

  private async waitForCondition(
    condition: () => Promise<boolean>,
    message: string,
    notMessage: string
  ): Promise<void> {
    const startTime = Date.now();
    let lastResult = false;

    while (Date.now() - startTime < this.timeout) {
      try {
        const result = await condition();
        lastResult = result;
        const pass = this.isNot ? !result : result;

        if (pass) {
          return; // Condition met!
        }

        await this.sleep(100);
      } catch (error) {
        // If there's an error checking the condition, continue retrying
        await this.sleep(100);
      }
    }

    // Timeout reached - throw appropriate error
    const expectedMessage = this.isNot ? notMessage : message;
    const actualState = lastResult ? 'was visible' : 'was not visible';

    throw new Error(
      `Timeout: Expected locator ${expectedMessage} within ${this.timeout}ms (${actualState})`
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
