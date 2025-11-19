export interface BrowserProvider {
  launch(options: LaunchOptions): Promise<Browser>;
  connect(options: ConnectOptions): Promise<Browser>;
}

export interface LaunchOptions {
  headless?: boolean;
  executablePath?: string;
  args?: string[];
  viewport?: {
    width: number;
    height: number;
  };
  [key: string]: any;
}

export interface ConnectOptions {
  browserWSEndpoint?: string;
  browserURL?: string;
}

export interface Browser {
  newContext(options?: ContextOptions): Promise<BrowserContext>;
  close(): Promise<void>;
  isConnected(): boolean;
}

export interface BrowserContext {
  newPage(): Promise<Page>;
  close(): Promise<void>;
  pages(): Page[];
}

export interface ContextOptions {
  viewport?: {
    width: number;
    height: number;
  };
  baseURL?: string;
  userAgent?: string;
  extraHTTPHeaders?: Record<string, string>;
}

export interface Page {
  // Navigation
  goTo(url: string, options?: GotoOptions): Promise<void>;
  reload(options?: ReloadOptions): Promise<void>;
  goBack(): Promise<void>;
  goForward(): Promise<void>;

  // Locators
  getByText(text: string | RegExp): Locator;
  getByLabel(label: string): Locator;
  getByRole(role: string, options?: { name?: string }): Locator;
  getByTestId(testId: string): Locator;
  getByPlaceholder(placeholder: string): Locator;
  locator(selector: string): Locator;
  query(selector: string): Locator;
  queryAll(selector: string): Locator;

  // Direct actions
  click(selector: string, options?: ClickOptions): Promise<void>;

  // Evaluation
  evaluate<T>(script: string | Function, arg?: any): Promise<T>;

  // Utilities
  delay(ms: number): Promise<void>;

  // Waiting
  waitForSelector(selector: string, options?: WaitOptions): Promise<void>;
  waitForURL(url: string | RegExp): Promise<void>;
  waitForLoadState(state?: LoadState): Promise<void>;

  // Properties
  url(): string;
  title(): Promise<string>;
  content(): Promise<string>;

  // Lifecycle
  close(): Promise<void>;
  isClosed(): boolean;
}

export interface Locator {
  // Refinement
  filter(options: { hasText?: string | RegExp }): Locator;
  first(): Locator;
  last(): Locator;
  nth(index: number): Locator;
  at(index: number): Locator;

  // Actions
  click(options?: ClickOptions): Promise<void>;
  dblclick(): Promise<void>;
  type(text: string, options?: TypeOptions): Promise<void>;
  press(key: string): Promise<void>;
  check(): Promise<void>;
  uncheck(): Promise<void>;
  hover(): Promise<void>;
  focus(): Promise<void>;
  submit(): Promise<void>;

  // Properties
  textContent(): Promise<string | null>;
  innerText(): Promise<string>;
  innerHTML(): Promise<string>;
  getAttribute(name: string): Promise<string | null>;
  isVisible(): Promise<boolean>;
  isEnabled(): Promise<boolean>;
  isChecked(): Promise<boolean>;

  // Waiting
  waitFor(options?: WaitForOptions): Promise<void>;

  // Count
  count(): Promise<number>;
}

export interface GotoOptions {
  timeout?: number;
  waitUntil?: LoadState | LoadState[];
}

export interface ReloadOptions {
  timeout?: number;
  waitUntil?: LoadState | LoadState[];
}

export interface ClickOptions {
  timeout?: number;
  force?: boolean;
  noWaitAfter?: boolean;
  button?: 'left' | 'right' | 'middle';
  clickCount?: number;
  delay?: number;
}

export interface TypeOptions {
  delay?: number;
  timeout?: number;
}

export interface WaitOptions {
  timeout?: number;
  state?: 'attached' | 'detached' | 'visible' | 'hidden';
}

export interface WaitForOptions {
  state?: 'attached' | 'detached' | 'visible' | 'hidden';
  timeout?: number;
}

export type LoadState = 'load' | 'domcontentloaded' | 'networkidle';
