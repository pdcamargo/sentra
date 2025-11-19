# Sentra

A lean, Playwright-inspired test runner for end-to-end testing with a familiar API and extensible architecture.

## Features

- 🎭 **Playwright-like API** - Familiar syntax with `test`, `expect`, and lifecycle hooks
- 🔗 **Chainable Commands** - Intuitive page and locator methods
- 🎯 **Smart Locators** - `getByText()`, `getByLabel()`, `getByRole()`, `getByTestId()`, etc.
- ⚡ **Auto-waiting** - Built-in waiting for elements to be visible, enabled, and stable
- 🔧 **TypeScript First** - Full type safety and excellent IDE support
- 🏗️ **Extensible** - Browser abstraction layer ready for multi-browser support
- 🎨 **Beautiful Console Output** - Colored test results with detailed error reporting

## Project Structure

```
sentra/
├── packages/
│   └── sentra/              # Main test runner package
│       ├── src/
│       │   ├── browser/     # Browser abstraction & CDP implementation
│       │   ├── locator/     # Locator API with chainable commands
│       │   ├── test/        # Test registration & API
│       │   ├── executor/    # Test execution engine
│       │   ├── expect/      # Assertion library
│       │   ├── config/      # Configuration system
│       │   ├── cli/         # CLI implementation
│       │   └── reporter/    # Test reporters
│       └── dist/            # Built output
└── apps/
    └── demo-app/            # Demo application for testing
        ├── public/          # Static HTML app
        └── tests/           # Example tests
```

## Installation

```bash
# Install dependencies
pnpm install

# Build the runner
pnpm --filter sentra build
```

## Quick Start

### 1. Create a config file

Create `sentra.config.ts` in your project root:

```typescript
import { defineConfig } from 'sentra';

export default defineConfig({
  baseURL: 'http://localhost:3000',
  testDir: './tests',
  testMatch: '**/*.test.ts',
  timeout: 30000,
  browser: {
    type: 'chromium',
    headless: false,
    viewport: { width: 1280, height: 720 },
  },
});
```

### 2. Write your first test

Create `tests/example.test.ts`:

```typescript
import { test, expect } from 'sentra';

test('should display welcome message', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Welcome')).toBeVisible();
});
```

### 3. Run tests

```bash
# Run tests
../../packages/sentra/dist/cli.js test
```

## Demo App

Run the demo to see Sentra in action:

```bash
# Terminal 1: Start the demo app
cd apps/demo-app
pnpm dev

# Terminal 2: Run tests
cd apps/demo-app
../../packages/sentra/dist/cli.js test
```

## API Documentation

See the full API documentation in [packages/sentra/README.md](packages/sentra/README.md)

## Development

```bash
# Install dependencies
pnpm install

# Build the runner
pnpm --filter sentra build

# Watch mode
pnpm --filter sentra dev
```
