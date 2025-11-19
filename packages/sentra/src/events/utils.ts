/**
 * Utility functions for event handling
 */

let idCounter = 0;

/**
 * Generate a unique event ID
 */
export function generateEventId(): string {
  return `evt_${Date.now()}_${idCounter++}`;
}

/**
 * Generate a unique test ID
 */
export function generateTestId(filePath: string, testPath: string[]): string {
  const normalized = filePath.replace(/[^a-zA-Z0-9]/g, "_");
  const pathHash = testPath.join("::").replace(/[^a-zA-Z0-9]/g, "_");
  return `${normalized}_${pathHash}_${idCounter++}`;
}

/**
 * Generate a unique file ID
 */
export function generateFileId(filePath: string): string {
  const normalized = filePath.replace(/[^a-zA-Z0-9]/g, "_");
  return `file_${normalized}_${Date.now()}`;
}

/**
 * Generate a unique suite ID
 */
export function generateSuiteId(
  filePath: string,
  suitePath: string[],
): string {
  const normalized = filePath.replace(/[^a-zA-Z0-9]/g, "_");
  const pathHash = suitePath.join("::").replace(/[^a-zA-Z0-9]/g, "_");
  return `suite_${normalized}_${pathHash}_${idCounter++}`;
}

/**
 * Generate a unique command ID
 */
export function generateCommandId(): string {
  return `cmd_${Date.now()}_${idCounter++}`;
}

/**
 * Generate a unique assertion ID
 */
export function generateAssertionId(): string {
  return `assert_${Date.now()}_${idCounter++}`;
}

/**
 * Generate a unique hook ID
 */
export function generateHookId(): string {
  return `hook_${Date.now()}_${idCounter++}`;
}

/**
 * Serialize error for event transmission
 */
export function serializeError(error: Error): {
  name: string;
  message: string;
  stack?: string;
} {
  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
  };
}
