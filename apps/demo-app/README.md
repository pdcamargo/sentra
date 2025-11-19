# Demo App - Issue Tracker

A simple issue tracker application to demonstrate Sentra's capabilities.

## Running the Demo

### 1. Start the Application

```bash
cd apps/demo-app
pnpm dev
```

This will start a local server at http://localhost:3000

### 2. Run the Tests

In a separate terminal:

```bash
cd apps/demo-app
../../packages/runner/dist/cli.js test
```

Or if you've built the runner and want to use the CLI directly:

```bash
node ../../packages/runner/dist/cli.js test
```

## What's Being Tested

The test suite ([tests/issues.test.ts](tests/issues.test.ts)) demonstrates:

1. **Element visibility testing** - Checking if the welcome message appears
2. **Form interaction** - Filling out and submitting the issue form
3. **List order verification** - Ensuring newest issues appear first
4. **Lifecycle hooks** - Using `beforeAll` and `afterAll`

## Test Breakdown

### Test 1: Welcome Message

```typescript
test('should display welcome message', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Welcome back!')).toBeVisible();
});
```

Tests that the welcome message appears on page load.

### Test 2: Create Issue

```typescript
test('should create a new issue', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Issue Title').fill('Test Issue');
  await page.getByLabel('Description').fill('This is a test issue description');
  await page.getByText('Create Issue').click();

  await expect(page.getByText('Test Issue')).toBeVisible();
  await expect(page.getByText('This is a test issue description')).toBeVisible();
});
```

Tests the complete flow of creating a new issue:
- Fill in the form fields
- Submit the form
- Verify the issue appears in the list

### Test 3: Issue Order

```typescript
test('last created issue should be first in the list', async ({ page }) => {
  await page.goto('/');

  // Create first issue
  await page.getByLabel('Issue Title').fill('First Issue');
  await page.getByLabel('Description').fill('First description');
  await page.getByText('Create Issue').click();
  await expect(page.getByText('First Issue')).toBeVisible();

  // Create second issue
  await page.getByLabel('Issue Title').fill('Second Issue');
  await page.getByLabel('Description').fill('Second description');
  await page.getByText('Create Issue').click();
  await expect(page.getByText('Second Issue')).toBeVisible();

  // Verify order
  const issues = await page.evaluate(() => {
    const issueElements = document.querySelectorAll('.issue h3');
    return Array.from(issueElements).map(el => el.textContent);
  });

  expect(issues[0]).toBe('Second Issue');
  expect(issues[1]).toBe('First Issue');
});
```

Tests that:
- Multiple issues can be created
- The most recently created issue appears first
- Uses page evaluation to extract data from the DOM

## Configuration

The test configuration is defined in [sentra.config.ts](sentra.config.ts):

```typescript
export default defineConfig({
  baseURL: 'http://localhost:3000',
  testDir: './tests',
  testMatch: '**/*.test.ts',
  timeout: 30000,
  browser: {
    type: 'chromium',
    headless: false,  // Set to true for CI/CD
    viewport: {
      width: 1280,
      height: 720,
    },
  },
});
```

## Modifying the Demo

### Add New Features

Edit [public/index.html](public/index.html) to add new features to the app.

### Add New Tests

Create new test files in the `tests/` directory following the pattern:

```typescript
import { test, expect } from 'sentra';

test('my new test', async ({ page }) => {
  // Your test code
});
```

## Tips

### Running in Headless Mode

For CI/CD or faster test execution, set `headless: true` in the config:

```typescript
browser: {
  headless: true,
}
```

### Debugging Tests

To debug a specific test:

1. Use `test.only()` to run just that test:
```typescript
test.only('my test', async ({ page }) => {
  // ...
});
```

2. Add `await page.evaluate(() => debugger)` to pause execution
3. Run with `headless: false` to see the browser

### Increasing Timeout

For slower operations, increase the timeout:

```typescript
export default defineConfig({
  timeout: 60000, // 60 seconds
});
```

## Next Steps

Try modifying the tests or the application to explore Sentra's features:

- Add validation to the form and test error messages
- Add a delete button and test deletion
- Add filtering/searching and test those features
- Create test fixtures for common operations
- Experiment with different locator strategies
