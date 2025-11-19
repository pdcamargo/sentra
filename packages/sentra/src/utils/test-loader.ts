import { glob } from 'glob';
import path from 'path';
import { pathToFileURL } from 'url';
import { globalRegistry, TestRegistry, setContextRegistry } from '../test/registry.js';
import type { TestSuite } from '../types/test.js';

export class TestLoader {
  async discoverTests(patterns: string | string[], cwd: string): Promise<string[]> {
    const testPatterns = Array.isArray(patterns) ? patterns : [patterns];
    const files: string[] = [];

    for (const pattern of testPatterns) {
      const matches = await glob(pattern, {
        cwd,
        absolute: true,
        ignore: ['**/node_modules/**', '**/dist/**', '**/build/**'],
      });
      files.push(...matches);
    }

    return [...new Set(files)]; // Remove duplicates
  }

  async loadTestFile(filePath: string, useIsolatedRegistry = false): Promise<TestSuite> {
    let registry: TestRegistry;

    if (useIsolatedRegistry) {
      // Create a new isolated registry for parallel execution
      registry = new TestRegistry();
      setContextRegistry(registry);
    } else {
      // Use global registry for sequential execution
      registry = globalRegistry;
      registry.reset();
    }

    console.log('[DEBUG] Loading test file, registry ready');

    // Convert file path to file URL for import
    const fileUrl = pathToFileURL(filePath).href;
    console.log('[DEBUG] File URL:', fileUrl);

    try {
      // Dynamically import the test file
      console.log('[DEBUG] About to import test file...');
      const module = await import(fileUrl);
      console.log('[DEBUG] Test file imported, module keys:', Object.keys(module));

      // Get the registered suite
      const suite = registry.getSuite();
      console.log('[DEBUG] Got suite from registry:', JSON.stringify(suite, null, 2));
      return suite;
    } catch (error) {
      console.log('[DEBUG] Error loading test file:', error);
      throw new Error(
        `Failed to load test file ${filePath}: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      if (useIsolatedRegistry) {
        // Clear the context registry
        setContextRegistry(null);
      }
    }
  }
}
