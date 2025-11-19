# Sentra Interactive UI

Sentra now includes an interactive UI similar to Cypress and Playwright, allowing you to see tests running in real-time with detailed execution information.

## Features

- **Real-time Test Execution**: Watch tests execute live with instant feedback
- **Test Tree View**: Browse all test files and their tests in a hierarchical tree
- **Command Log**: See every command, assertion, and interaction as they happen
- **Worker Panel**: Monitor parallel test execution across multiple workers
- **Live Statistics**: Track pass/fail rates, duration, and test counts in real-time
- **Event Streaming**: WebSocket-based architecture for zero-latency updates

## Usage

### CLI Flags

Run tests with UI mode enabled:

```bash
# Enable UI with default settings (port 9223, auto-open browser)
pnpm test --ui

# Specify custom port
pnpm test --ui --ui-port 8080

# Disable auto-open browser
pnpm test --ui --no-ui-open
```

### Configuration File

Add UI configuration to your `sentra.config.ts`:

```typescript
import { defineConfig } from 'sentra';

export default defineConfig({
  // ... other config

  ui: {
    enabled: true,    // Enable UI mode
    port: 9223,       // Port for UI server (default: 9223)
    open: true,       // Auto-open browser (default: true)
  },
});
```

## UI Components

### Test Tree (Sidebar)
- Shows all discovered test files
- Displays test hierarchy with suites
- Real-time status indicators (✓ passed, ✗ failed, ⏳ running, ○ pending)
- Test duration for completed tests

### Command Log (Main Area)
- Live stream of all commands executed
- Shows `page.goTo()`, `click()`, and other browser actions
- Displays assertions with `expect()` matchers
- Console output from tests
- Page errors captured during execution
- Timestamps with millisecond precision

### Test Statistics (Top Bar)
- Total tests count
- Passed/Failed/Skipped tests
- Pass rate percentage
- Total files
- Overall duration

### Worker Panel (Bottom)
- Shows all active workers in parallel mode
- Current file each worker is executing
- Current test being run
- Worker status (running/idle)

## Architecture

The UI is built with:
- **Event System**: Comprehensive event tracking for all test lifecycle events
- **WebSocket Server**: Real-time event streaming from runner to UI
- **React + Vite**: Modern, fast UI with instant updates
- **Event Aggregator**: Centralized event collection with indexing and querying

## Development

### Building the UI

The UI is automatically built as part of the main build:

```bash
pnpm build
```

Or build just the UI app:

```bash
cd apps/ui-app
pnpm build
```

### Development Mode

Run the UI in development mode for hot-reload:

```bash
cd apps/ui-app
pnpm dev
```

Then run tests with `--ui --ui-port 9223` (UI dev server expects WebSocket on 9223).

## How It Works

1. **Event Instrumentation**: All test runner actions (page navigation, clicks, assertions) emit events
2. **Event Aggregation**: TestEventAggregator collects and indexes all events by test, file, worker
3. **WebSocket Streaming**: UIServer broadcasts events in real-time to connected clients
4. **React UI**: Browser receives events via WebSocket and updates components instantly
5. **Parallel Support**: Worker IDs track which worker is executing which test

## Event Types

The system tracks these event types:
- `run:start` / `run:end` - Test run lifecycle
- `file:start` / `file:end` - File execution
- `suite:start` / `suite:end` - Test suite execution
- `test:start` / `test:end` - Individual test execution
- `command:start` / `command:end` - Browser commands (page.goTo, click, etc.)
- `assertion:start` / `assertion:end` - Expect assertions
- `console` - Console output from tests
- `page:error` - Errors captured from the page

All events include timestamps, worker IDs (for parallel execution), and contextual data.

## Tips

- Use `--ui` during development to see tests execute visually
- The UI server can handle multiple browser connections simultaneously
- Events are preserved - connecting after tests start will replay event history
- Worker panel only appears when using `workers > 1` in config
- UI falls back to debug HTML if UI app is not built

## Troubleshooting

**UI doesn't open automatically**
- Check if port 9223 is available
- Try `--ui-port 8080` to use a different port

**UI shows "Disconnected"**
- Ensure test runner is still running
- Check WebSocket connection isn't blocked by firewall

**Blank UI**
- Rebuild with `pnpm build` to ensure UI assets are generated
- Check browser console for errors

**Events not appearing**
- Event emission is automatic for instrumented code
- Custom page/locator usage may need manual instrumentation
