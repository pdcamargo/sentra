import { z } from 'zod';

export const ConfigSchema = z.object({
  baseURL: z.string().optional(),
  testDir: z.string().default('./tests'),
  testMatch: z.union([z.string(), z.array(z.string())]).default('**/*.test.ts'),
  timeout: z.number().default(30000),
  retries: z.number().default(0),
  workers: z.number().default(1),

  browser: z.object({
    type: z.enum(['chromium']).default('chromium'),
    headless: z.boolean().default(false),
    viewport: z.object({
      width: z.number().default(1280),
      height: z.number().default(720),
    }).optional(),
    launchOptions: z.record(z.any()).optional(),
  }).default({}),

  use: z.object({
    screenshot: z.enum(['off', 'on', 'only-on-failure']).default('only-on-failure'),
    video: z.enum(['off', 'on', 'retain-on-failure']).default('off'),
    trace: z.enum(['off', 'on', 'on-first-retry']).default('off'),
  }).optional(),

  reporters: z.array(z.union([
    z.enum(['console', 'html', 'json']),
    z.object({
      name: z.string(),
      options: z.record(z.any()).optional(),
    }),
  ])).default(['console']),

  webServer: z.object({
    command: z.string(),
    port: z.number(),
    timeout: z.number().default(60000),
    reuseExistingServer: z.boolean().default(false),
  }).optional(),

  ui: z.object({
    enabled: z.boolean().default(false),
    port: z.number().default(9223),
    open: z.boolean().default(true),
  }).optional(),
});

export type Config = z.infer<typeof ConfigSchema>;

export function defineConfig(config: Partial<Config>): Config {
  return ConfigSchema.parse(config);
}
