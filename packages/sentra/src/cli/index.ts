#!/usr/bin/env node

import { Command } from 'commander';
import { TestRunner } from './runner.js';

const program = new Command();

program
  .name('sentra')
  .description('Sentra - A lean Playwright-inspired test runner')
  .version('0.0.1');

program
  .command('test')
  .description('Run tests')
  .option('-c, --config <path>', 'Path to config file')
  .option('--ui', 'Enable interactive UI mode')
  .option('--ui-port <port>', 'Port for UI server (default: 9223)', parseInt)
  .option('--no-ui-open', 'Do not auto-open browser for UI')
  .action(async (options) => {
    try {
      const runner = new TestRunner();
      await runner.run(options);
      process.exit(0);
    } catch (error) {
      console.error('Error running tests:', error);
      process.exit(1);
    }
  });

program
  .command('run')
  .description('Run tests (alias for test)')
  .option('-c, --config <path>', 'Path to config file')
  .option('--ui', 'Enable interactive UI mode')
  .option('--ui-port <port>', 'Port for UI server (default: 9223)', parseInt)
  .option('--no-ui-open', 'Do not auto-open browser for UI')
  .action(async (options) => {
    try {
      const runner = new TestRunner();
      await runner.run(options);
      process.exit(0);
    } catch (error) {
      console.error('Error running tests:', error);
      process.exit(1);
    }
  });

program
  .command('init')
  .description('Initialize Sentra in your project')
  .action(() => {
    console.log('Init command not yet implemented');
    // TODO: Create default config file and example tests
  });

// Default command (run tests)
if (process.argv.length === 2) {
  const runner = new TestRunner();
  runner.run().catch((error) => {
    console.error('Error running tests:', error);
    process.exit(1);
  });
} else {
  program.parse();
}
