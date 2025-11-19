import { cosmiconfig } from 'cosmiconfig';
import { Config, ConfigSchema } from '../types/config.js';
import { pathToFileURL } from 'url';
import path from 'path';

const explorer = cosmiconfig('sentra', {
  searchPlaces: [
    'sentra.config.ts',
    'sentra.config.js',
    'sentra.config.mjs',
    'sentra.config.cjs',
    'sentra.config.json',
    '.sentrarc',
    '.sentrarc.json',
    '.sentrarc.js',
  ],
  loaders: {
    '.ts': async (filepath) => {
      // For TypeScript files, we need to use dynamic import
      // In production, users should compile their config or use ts-node
      const fileUrl = pathToFileURL(filepath).href;
      const module = await import(fileUrl);
      return module.default || module;
    },
  },
});

export async function loadConfig(configPath?: string): Promise<Config> {
  try {
    let result;

    if (configPath) {
      // Load specific config file
      const absolutePath = path.resolve(process.cwd(), configPath);
      result = await explorer.load(absolutePath);
    } else {
      // Search for config file
      result = await explorer.search();
    }

    if (!result || !result.config) {
      // Return default config if no config file found
      return ConfigSchema.parse({});
    }

    // Validate and parse config
    return ConfigSchema.parse(result.config);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to load config: ${error.message}`);
    }
    throw error;
  }
}

export async function findConfigPath(): Promise<string | null> {
  const result = await explorer.search();
  return result?.filepath || null;
}
