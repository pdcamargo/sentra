/**
 * Mirror of event types from runner package
 * These are the events received from the WebSocket server
 */

export interface SerializedElement {
  tag: string;
  html: string;
  innerText: string;
  textContent: string;
  attributes: Record<string, string>;
  boundingBox?: { x: number; y: number; width: number; height: number };
  isVisible: boolean;
  styles?: Record<string, string>;
}

export interface SerializedResult {
  type: 'element' | 'elements' | 'primitive' | 'void' | 'object';
  element?: SerializedElement;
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
  primitive?: string | number | boolean | null;
  object?: any;
}

export interface BaseEvent {
  id: string;
  timestamp: number;
  workerId?: string;
}

export interface RunStartEvent extends BaseEvent {
  type: 'run:start';
  config: any;
  totalTests: number;
  totalFiles: number;
}

export interface RunEndEvent extends BaseEvent {
  type: 'run:end';
  duration: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
}

export interface TestFileStartEvent extends BaseEvent {
  type: 'file:start';
  fileId: string;
  filePath: string;
  testCount: number;
}

export interface TestFileEndEvent extends BaseEvent {
  type: 'file:end';
  fileId: string;
  filePath: string;
  duration: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
}

export interface SuiteStartEvent extends BaseEvent {
  type: 'suite:start';
  suiteId: string;
  fileId: string;
  suiteName: string;
  suitePath: string[];
}

export interface SuiteEndEvent extends BaseEvent {
  type: 'suite:end';
  suiteId: string;
  duration: number;
}

export interface TestStartEvent extends BaseEvent {
  type: 'test:start';
  testId: string;
  fileId: string;
  testName: string;
  suitePath: string[];
}

export interface TestEndEvent extends BaseEvent {
  type: 'test:end';
  testId: string;
  result: {
    name: string;
    status: 'passed' | 'failed' | 'skipped' | 'timeout';
    duration: number;
    error?: {
      name: string;
      message: string;
      stack?: string;
    };
  };
}

export interface CommandStartEvent extends BaseEvent {
  type: 'command:start';
  commandId: string;
  testId: string;
  command: string;
  target?: string;
  args?: any[];
  parentCommandId?: string;
  chainDepth?: number;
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
  type: 'command:end';
  commandId: string;
  duration: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  result?: SerializedResult;
}

export interface AssertionStartEvent extends BaseEvent {
  type: 'assertion:start';
  assertionId: string;
  testId: string;
  matcher: string;
  target: string;
  targetElement?: SerializedElement;
  expected: any;
  negated?: boolean;
}

export interface AssertionEndEvent extends BaseEvent {
  type: 'assertion:end';
  assertionId: string;
  duration: number;
  passed: boolean;
  actual?: any;
  actualElement?: SerializedElement;
  reason?: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export interface HookStartEvent extends BaseEvent {
  type: 'hook:start';
  hookId: string;
  hookType: 'beforeAll' | 'beforeEach' | 'afterEach' | 'afterAll';
  testId?: string;
  suiteId?: string;
}

export interface HookEndEvent extends BaseEvent {
  type: 'hook:end';
  hookId: string;
  duration: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export interface ConsoleEvent extends BaseEvent {
  type: 'console';
  testId: string;
  level: 'log' | 'info' | 'warn' | 'error' | 'debug';
  message: string;
  args: any[];
}

export interface PageErrorEvent extends BaseEvent {
  type: 'page:error';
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
