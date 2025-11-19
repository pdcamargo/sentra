/**
 * Event types for real-time test execution tracking
 */

import type { TestResult } from "../types/test.js";
import type { Config } from "../config/index.js";
import type { SerializedResult, SerializedElement } from "./serializers.js";

export interface BaseEvent {
  /** Unique event ID */
  id: string;
  /** Unix timestamp in milliseconds */
  timestamp: number;
  /** Worker ID that emitted this event (if from a worker) */
  workerId?: string;
}

export interface RunStartEvent extends BaseEvent {
  type: "run:start";
  config: Config;
  totalTests: number;
  totalFiles: number;
}

export interface RunEndEvent extends BaseEvent {
  type: "run:end";
  duration: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
}

export interface TestFileStartEvent extends BaseEvent {
  type: "file:start";
  /** Unique file ID */
  fileId: string;
  /** Full path to test file */
  filePath: string;
  /** Number of tests in this file */
  testCount: number;
}

export interface TestFileEndEvent extends BaseEvent {
  type: "file:end";
  fileId: string;
  filePath: string;
  duration: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
}

export interface SuiteStartEvent extends BaseEvent {
  type: "suite:start";
  /** Unique suite ID */
  suiteId: string;
  /** Parent suite ID (if nested) */
  parentSuiteId?: string;
  /** File this suite belongs to */
  fileId: string;
  /** Suite name */
  name: string;
  /** Full path to this suite (e.g., ["Outer Suite", "Inner Suite"]) */
  suitePath: string[];
}

export interface SuiteEndEvent extends BaseEvent {
  type: "suite:end";
  suiteId: string;
  duration: number;
}

export interface TestStartEvent extends BaseEvent {
  type: "test:start";
  /** Unique test ID */
  testId: string;
  /** File this test belongs to */
  fileId: string;
  /** Suite this test belongs to */
  suiteId?: string;
  /** Full path to parent suites (e.g., ["Form Tests", "Validation"]) */
  suitePath: string[];
  /** Test name */
  testName: string;
  /** Test timeout in ms */
  timeout: number;
  /** Current retry attempt (0 for first attempt) */
  retryAttempt: number;
}

export interface TestEndEvent extends BaseEvent {
  type: "test:end";
  testId: string;
  result: TestResult;
}

export interface CommandStartEvent extends BaseEvent {
  type: "command:start";
  /** Test this command belongs to */
  testId: string;
  /** Unique command ID */
  commandId: string;
  /** Command name (e.g., 'goTo', 'click', 'type') */
  command: string;
  /** Locator description if applicable */
  target?: string;
  /** Command arguments */
  args: any[];
  /** Parent command ID (for command chains) */
  parentCommandId?: string;
  /** Depth in command chain (0 for root commands) */
  chainDepth?: number;
  /** Element(s) that the command is targeting */
  targetElements?: SerializedElement | {
    type: 'elements';
    elements?: Array<{
      index: number;
      tag: string;
      html: string;
      innerText: string;
      textContent: string;
      attributes: Record<string, string>;
      isVisible: boolean;
    }>;
    elementCount?: number;
    truncated?: boolean;
  };
}

export interface CommandEndEvent extends BaseEvent {
  type: "command:end";
  testId: string;
  commandId: string;
  /** Command duration in ms */
  duration: number;
  /** Error if command failed */
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  /** Serialized return value from command */
  result?: SerializedResult;
}

export interface AssertionStartEvent extends BaseEvent {
  type: "assertion:start";
  testId: string;
  /** Unique assertion ID */
  assertionId: string;
  /** Assertion matcher name (e.g., 'toBeVisible', 'toHaveText') */
  matcher: string;
  /** Locator description */
  target: string;
  /** Full element context */
  targetElement?: SerializedElement;
  /** Expected value */
  expected?: any;
  /** Whether this is a negated assertion (.not) */
  negated?: boolean;
}

export interface AssertionEndEvent extends BaseEvent {
  type: "assertion:end";
  testId: string;
  assertionId: string;
  /** Whether assertion passed */
  passed: boolean;
  /** Actual value (if available) */
  actual?: any;
  /** Element state at assertion time */
  actualElement?: SerializedElement;
  /** Human-readable failure reason */
  reason?: string;
  /** Duration in ms */
  duration: number;
  /** Error if assertion failed */
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export interface HookStartEvent extends BaseEvent {
  type: "hook:start";
  /** Test or suite this hook belongs to */
  testId?: string;
  suiteId?: string;
  /** Unique hook ID */
  hookId: string;
  /** Hook type */
  hookType: "beforeAll" | "afterAll" | "beforeEach" | "afterEach";
}

export interface HookEndEvent extends BaseEvent {
  type: "hook:end";
  hookId: string;
  duration: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export interface ConsoleEvent extends BaseEvent {
  type: "console";
  testId: string;
  /** Console method (log, warn, error, etc.) */
  method: string;
  /** Console arguments */
  args: any[];
}

export interface PageErrorEvent extends BaseEvent {
  type: "page:error";
  testId: string;
  error: {
    name: string;
    message: string;
    stack?: string;
  };
}

export type TestEvent =
  | RunStartEvent
  | RunEndEvent
  | TestFileStartEvent
  | TestFileEndEvent
  | SuiteStartEvent
  | SuiteEndEvent
  | TestStartEvent
  | TestEndEvent
  | CommandStartEvent
  | CommandEndEvent
  | AssertionStartEvent
  | AssertionEndEvent
  | HookStartEvent
  | HookEndEvent
  | ConsoleEvent
  | PageErrorEvent;

/**
 * Event filter options
 */
export interface EventFilter {
  /** Filter by event types */
  types?: TestEvent["type"][];
  /** Filter by test ID */
  testId?: string;
  /** Filter by file ID */
  fileId?: string;
  /** Filter by worker ID */
  workerId?: string;
  /** Filter by time range */
  timeRange?: {
    start: number;
    end: number;
  };
}
