# sentra

A lean Playwright-inspired test runner with familiar API and extensible architecture.

## Installation

```bash
npm install sentra
# or
pnpm add sentra
```

## API Reference

### Test API

#### `test(name, testFn)`

Define a test case.

```typescript
test('should work', async ({ page, context, browser }) => {
  await page.goto('/');
  // Test code
});
```

#### `test.skip(name, testFn)`

Skip a test.

```typescript
test.skip('not implemented yet', async ({ page }) => {
  // This test will be skipped
});
```

#### `test.only(name, testFn)`

Run only this test (useful for debugging).

```typescript
test.only('debug this test', async ({ page }) => {
  // Only this test will run
});
```

#### `test.describe(name, suiteFn)`

Group related tests together.

```typescript
test.describe('Login flow', () => {
  test('should login successfully', async ({ page }) => {});
  test('should show error on invalid credentials', async ({ page }) => {});
});
```

#### Lifecycle Hooks

```typescript
test.beforeAll(async () => {
  // Runs once before all tests in the file
});

test.afterAll(async () => {
  // Runs once after all tests in the file
});

test.beforeEach(async ({ page }) => {
  // Runs before each test
  await page.goTo('/');
});

test.afterEach(async ({ page }) => {
  // Runs after each test
});
```

### Page API

The `page` object provides methods to interact with the browser page.

#### Navigation

```typescript
// Navigate to URL (absolute or relative to baseURL)
await page.goTo('/login');
await page.goTo('https://example.com');

// Navigation controls
await page.reload();
await page.goBack();
await page.goForward();

// Wait for navigation
await page.waitForURL('/dashboard');
await page.waitForLoadState('load');
```

#### Locators

Locators are the recommended way to find elements on the page.

```typescript
// By text content
page.getByText('Submit')
page.getByText(/submit/i)

// By label (finds associated input)
page.getByLabel('Username')
page.getByLabel('Email address')

// By ARIA role
page.getByRole('button')
page.getByRole('button', { name: 'Submit' })

// By test ID (data-testid attribute)
page.getByTestId('submit-button')

// By placeholder
page.getByPlaceholder('Enter your email')

// By CSS selector
page.locator('button.primary')
page.locator('#submit')

// Query selector (returns Locator)
page.query('form')
page.queryAll('.item')
```

#### Direct Actions

```typescript
// Click element
await page.click('button');
```

#### Evaluation

```typescript
// Run JavaScript in page context
const title = await page.evaluate(() => {
  return document.title;
});

// With arguments
const text = await page.evaluate((selector) => {
  return document.querySelector(selector)?.textContent;
}, '.title');
```

#### Utilities

```typescript
// Wait/delay execution
await page.delay(1000); // Wait 1 second
```

#### Waiting

```typescript
// Wait for selector
await page.waitForSelector('.loading', { state: 'hidden' });

// Wait for URL
await page.waitForURL('/success');
await page.waitForURL(/\/dashboard/);

// Wait for load state
await page.waitForLoadState('load');
await page.waitForLoadState('domcontentloaded');
await page.waitForLoadState('networkidle');
```

#### Page Properties

```typescript
// Get current URL
const url = page.url();

// Get page title
const title = await page.title();

// Get page HTML
const html = await page.content();

// Check if closed
const closed = page.isClosed();
```

### Locator API

Locators represent a way to find elements on the page. They support chaining and auto-waiting.

#### Refinement

```typescript
const locator = page.getByRole('button');

// Filter by text
locator.filter({ hasText: 'Submit' })
locator.filter({ hasText: /submit/i })

// Get specific instance
locator.first()
locator.last()
locator.nth(2)
```

#### Actions

All actions automatically wait for the element to be actionable.

```typescript
// Click
await locator.click();
await locator.click({ button: 'right' });
await locator.dblclick();

// Type text
await locator.type('text value');
await locator.type('slow typing', { delay: 100 }); // With delay

// Press key
await locator.press('Enter');
await locator.press('Control+A');

// Checkbox/radio
await locator.check();
await locator.uncheck();

// Hover
await locator.hover();

// Focus
await locator.focus();

// Submit form
await locator.submit();
```

#### Properties

```typescript
// Get text
const text = await locator.textContent();
const innerText = await locator.innerText();

// Get HTML
const html = await locator.innerHTML();

// Get attribute
const href = await locator.getAttribute('href');
const className = await locator.getAttribute('class');

// Check state
const visible = await locator.isVisible();
const enabled = await locator.isEnabled();
const checked = await locator.isChecked();
```

#### Waiting

```typescript
// Wait for element state
await locator.waitFor({ state: 'visible' });
await locator.waitFor({ state: 'hidden' });
await locator.waitFor({ state: 'attached' });
await locator.waitFor({ state: 'detached' });

// With timeout
await locator.waitFor({ state: 'visible', timeout: 5000 });
```

#### Count

```typescript
// Get number of matching elements
const count = await locator.count();
```

### Expect API

The `expect` function provides assertions for testing.

#### Basic Matchers

```typescript
// Equality
expect(value).toBe(5);
expect(obj).toEqual({ name: 'John' });

// Truthiness
expect(value).toBeTruthy();
expect(value).toBeFalsy();
expect(value).toBeNull();
expect(value).toBeUndefined();

// Comparison
expect(value).toBeGreaterThan(10);
expect(value).toBeLessThan(100);

// Contains
expect(array).toContain(item);
expect(string).toContain('substring');
```

#### Locator Matchers

All locator matchers are async and include auto-waiting.

```typescript
// Visibility
await expect(locator).toBeVisible();
await expect(locator).toBeHidden();

// DOM existence (regardless of visibility)
await expect(locator).toExistInDom();

// State
await expect(locator).toBeEnabled();
await expect(locator).toBeDisabled();
await expect(locator).toBeChecked();

// Text content
await expect(locator).toHaveText('exact text');
await expect(locator).toHaveText(/pattern/);

// Attributes
await expect(locator).toHaveAttribute('href', '/path');
await expect(locator).toHaveAttribute('disabled'); // Just check existence

// Value (for inputs)
await expect(locator).toHaveValue('input value');

// Count
await expect(locator).toHaveCount(5);
```

#### Negation

All matchers support negation with `.not`:

```typescript
expect(value).not.toBe(5);
await expect(locator).not.toBeVisible();
await expect(locator).not.toHaveText('wrong text');
```

### Configuration

Create `sentra.config.ts`:

```typescript
import { defineConfig } from 'sentra';

export default defineConfig({
  // Base URL for relative navigation
  baseURL: 'http://localhost:3000',

  // Test directory (relative to config file)
  testDir: './tests',

  // Test file patterns
  testMatch: '**/*.test.ts',
  // or multiple patterns
  testMatch: ['**/*.test.ts', '**/*.spec.ts'],

  // Default timeout (ms)
  timeout: 30000,

  // Retries on failure
  retries: 2,

  // Number of parallel workers (not yet implemented)
  workers: 1,

  // Browser configuration
  browser: {
    type: 'chromium', // Only chromium supported currently
    headless: false,
    viewport: {
      width: 1280,
      height: 720,
    },
    // Additional puppeteer launch options
    launchOptions: {
      args: ['--no-sandbox'],
    },
  },

  // Reporters
  reporters: ['console'],
});
```

### CLI

```bash
# Run all tests
sentra test

# Specify config file
sentra test --config path/to/config.ts

# Run command (alias for test)
sentra run
```

## Examples

### Basic Test

```typescript
import { test, expect } from 'sentra';

test('homepage loads correctly', async ({ page }) => {
  await page.goTo('/');
  await expect(page.getByText('Welcome')).toBeVisible();
});
```

### Form Interaction

```typescript
test('user can submit form', async ({ page }) => {
  await page.goTo('/contact');

  // Fill form
  await page.getByLabel('Name').type('John Doe');
  await page.getByLabel('Email').type('john@example.com');
  await page.getByLabel('Message').type('Hello world');

  // Submit
  await page.query('form').submit();
  // Or click the button: await page.getByRole('button', { name: 'Send' }).click();

  // Verify success
  await expect(page.getByText('Message sent')).toBeVisible();
});
```

### Using Locators

```typescript
test('filter items by status', async ({ page }) => {
  await page.goTo('/items');

  // Click all checkboxes with "active" text
  const checkboxes = page.getByRole('checkbox').filter({ hasText: 'Active' });
  const count = await checkboxes.count();

  for (let i = 0; i < count; i++) {
    await checkboxes.nth(i).check();
  }

  // Verify selection
  await expect(page.getByText('2 items selected')).toBeVisible();
});
```

### Using Hooks

```typescript
test.describe('User Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goTo('/login');
    await page.getByLabel('Username').type('admin');
    await page.getByLabel('Password').type('password');
    await page.getByRole('button', { name: 'Login' }).click();
    await page.waitForURL('/dashboard');
  });

  test('can create user', async ({ page }) => {
    await page.goTo('/users/new');
    // ...
  });

  test('can edit user', async ({ page }) => {
    await page.goTo('/users/1/edit');
    // ...
  });

  test.afterEach(async ({ page }) => {
    // Logout after each test
    await page.getByText('Logout').click();
  });
});
```

### Page Evaluation

```typescript
test('can manipulate page state', async ({ page }) => {
  await page.goTo('/');

  // Get data from page
  const items = await page.evaluate(() => {
    const elements = document.querySelectorAll('.item');
    return Array.from(elements).map(el => el.textContent);
  });

  expect(items).toContain('Item 1');

  // Set data in page
  await page.evaluate(() => {
    localStorage.setItem('theme', 'dark');
    window.location.reload();
  });
});
```

## TypeScript

Full TypeScript support with types for all APIs:

```typescript
import type { Page, Locator, TestFixtures } from 'sentra';

// Custom helper function
async function login(page: Page, username: string, password: string) {
  await page.goTo('/login');
  await page.getByLabel('Username').type(username);
  await page.getByLabel('Password').type(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

// Use in tests
test('dashboard requires auth', async ({ page }) => {
  await login(page, 'admin', 'password');
  await expect(page.getByText('Dashboard')).toBeVisible();
});
```

## Architecture

### Browser Abstraction

Sentra uses a browser abstraction layer that allows for future multi-browser support:

- **BrowserProvider**: Abstract interface for browser providers
- **ChromiumProvider**: Current implementation using Puppeteer-core (Chrome DevTools Protocol)
- Future providers can be added for Firefox (WebDriver), WebKit, etc.

### Command Queue

All page actions are automatically queued and executed in order:

```typescript
// These execute in sequence, even without awaiting each one
const promise1 = page.goTo('/');
const promise2 = page.click('button');
const promise3 = page.getByLabel('input').type('text');

// Wait for all to complete
await Promise.all([promise1, promise2, promise3]);
```

### Auto-waiting

Locator actions automatically wait for:
1. Element to exist in the DOM
2. Element to be visible
3. Element to be enabled (for inputs)
4. Element to be stable (no animations)
5. Action to complete successfully

## License

MIT
