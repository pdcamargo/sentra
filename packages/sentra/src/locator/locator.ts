import type {
  Page as PuppeteerPage,
  ElementHandle,
  KeyInput,
} from "puppeteer-core";
import type {
  Locator,
  ClickOptions,
  TypeOptions,
  WaitForOptions,
} from "../types/browser.js";

export interface LocatorSelector {
  type: "css" | "text" | "label" | "role" | "testId" | "placeholder";
  value: string | RegExp;
  options?: Record<string, any>;
}

export class ChromiumLocator implements Locator {
  private filters: Array<{ hasText?: string | RegExp }> = [];
  private index?: number;
  private indexType?: "first" | "last" | "nth" | "at";

  constructor(
    private page: PuppeteerPage,
    private selector: LocatorSelector
  ) {}

  // Refinement methods
  filter(options: { hasText?: string | RegExp }): Locator {
    const newLocator = this.clone();
    newLocator.filters.push(options);
    return newLocator;
  }

  first(): Locator {
    const newLocator = this.clone();
    newLocator.indexType = "first";
    newLocator.index = 0;
    return newLocator;
  }

  last(): Locator {
    const newLocator = this.clone();
    newLocator.indexType = "last";
    return newLocator;
  }

  nth(index: number): Locator {
    const newLocator = this.clone();
    newLocator.indexType = "nth";
    newLocator.index = index;
    return newLocator;
  }

  at(index: number): Locator {
    const newLocator = this.clone();
    newLocator.indexType = "at";
    newLocator.index = index;
    return newLocator;
  }

  // Action methods
  async click(options?: ClickOptions): Promise<void> {
    await this.waitFor({ state: "visible", timeout: options?.timeout });
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    await element.click({
      button: options?.button,
      clickCount: options?.clickCount,
      delay: options?.delay,
    });
  }

  async dblclick(): Promise<void> {
    await this.click({ clickCount: 2 });
  }

  async press(key: string): Promise<void> {
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    await element.press(key as KeyInput);
  }

  async type(text: string, options?: TypeOptions): Promise<void> {
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    await element.type(text, { delay: options?.delay });
  }

  async check(): Promise<void> {
    const isChecked = await this.isChecked();
    if (!isChecked) {
      await this.click();
    }
  }

  async uncheck(): Promise<void> {
    const isChecked = await this.isChecked();
    if (isChecked) {
      await this.click();
    }
  }

  async hover(): Promise<void> {
    await this.waitFor({ state: "visible" });
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    await element.hover();
  }

  async focus(): Promise<void> {
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    await element.focus();
  }

  async submit(): Promise<void> {
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    await element.evaluate((el) => {
      if (el instanceof HTMLFormElement) {
        el.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      } else {
        throw new Error('Element is not a form');
      }
    });
  }

  // Property methods
  async textContent(): Promise<string | null> {
    const element = await this.getElement();
    if (!element) return null;

    return await element.evaluate((el) => el.textContent);
  }

  async innerText(): Promise<string> {
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    return await element.evaluate((el) => (el as HTMLElement).innerText);
  }

  async innerHTML(): Promise<string> {
    const element = await this.getElement();
    if (!element) {
      throw new Error(`Element not found: ${this.toString()}`);
    }

    return await element.evaluate((el) => el.innerHTML);
  }

  async getAttribute(name: string): Promise<string | null> {
    const element = await this.getElement();
    if (!element) return null;

    return await element.evaluate(
      (el, attrName) => el.getAttribute(attrName),
      name
    );
  }

  async isVisible(): Promise<boolean> {
    try {
      const element = await this.getElement();
      if (!element) return false;

      return await element.evaluate((el) => {
        // Check if element is connected to the DOM
        if (!el.isConnected) return false;

        // Check computed styles
        const style = window.getComputedStyle(el);
        if (style.display === "none") return false;
        if (style.visibility === "hidden") return false;
        if (style.opacity === "0") return false;

        // Check if element has dimensions
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;

        // Check if any parent element is hidden
        let parent = el.parentElement;
        while (parent) {
          const parentStyle = window.getComputedStyle(parent);
          if (parentStyle.display === "none") return false;
          if (parentStyle.visibility === "hidden") return false;
          parent = parent.parentElement;
        }

        return true;
      });
    } catch {
      return false;
    }
  }

  async isEnabled(): Promise<boolean> {
    try {
      const element = await this.getElement();
      if (!element) return false;

      return await element.evaluate((el) => {
        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLButtonElement
        ) {
          return !el.disabled;
        }
        return true;
      });
    } catch {
      return false;
    }
  }

  async isChecked(): Promise<boolean> {
    try {
      const element = await this.getElement();
      if (!element) return false;

      return await element.evaluate((el) => {
        if (el instanceof HTMLInputElement) {
          return el.checked;
        }
        return false;
      });
    } catch {
      return false;
    }
  }

  async waitFor(options?: WaitForOptions): Promise<void> {
    const timeout = options?.timeout || 30000;
    const state = options?.state || "visible";

    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      try {
        const element = await this.getElement();

        if (!element) {
          if (state === "detached" || state === "hidden") {
            return;
          }
          await this.sleep(100);
          continue;
        }

        switch (state) {
          case "attached":
            return;
          case "detached":
            throw new Error("Element is still attached");
          case "visible":
            if (await this.isVisible()) return;
            break;
          case "hidden":
            if (!(await this.isVisible())) return;
            break;
        }

        await this.sleep(100);
      } catch (error) {
        if (state === "detached") return;
        throw error;
      }
    }

    throw new Error(
      `Timeout waiting for element to be ${state}: ${this.toString()}`
    );
  }

  async count(): Promise<number> {
    const elements = await this.getAllElements();
    return elements.length;
  }

  // Helper methods
  private async getElement(): Promise<ElementHandle | null> {
    const elements = await this.getAllElements();

    if (elements.length === 0) return null;

    if (this.indexType === "first" || this.index === 0) {
      return elements[0] || null;
    }

    if (this.indexType === "last") {
      return elements[elements.length - 1] || null;
    }

    if (this.indexType === "nth" && this.index !== undefined) {
      return elements[this.index] || null;
    }

    if (this.indexType === "at" && this.index !== undefined) {
      // Support negative indices like Array.at()
      const actualIndex = this.index < 0 ? elements.length + this.index : this.index;
      return elements[actualIndex] || null;
    }

    return elements[0] || null;
  }

  private async getAllElements(): Promise<ElementHandle[]> {
    // For text selectors, we need to find elements differently
    if (this.selector.type === "text") {
      const text = this.selector.value;

      // Use page.evaluate to find all elements containing the text
      const elements = await this.page.evaluateHandle((searchText) => {
        const allElements = document.querySelectorAll("*");
        const matches: Element[] = [];

        for (const el of allElements) {
          // Check direct text content (not including children)
          const textContent = el.textContent || "";

          if (typeof searchText === "string") {
            if (textContent.includes(searchText)) {
              matches.push(el);
            }
          }
          // Note: RegExp matching would need to be done outside evaluate
        }

        return matches;
      }, text);

      // Convert to element handles
      const props = await elements.getProperties();
      const elementHandles: ElementHandle[] = [];
      for (const prop of props.values()) {
        const handle = prop.asElement();
        if (handle) {
          elementHandles.push(handle as ElementHandle<Element>);
        }
      }

      return this.applyFilters(elementHandles);
    }

    // For label selectors, find the associated input
    if (this.selector.type === "label") {
      const labelText = this.selector.value as string;

      const elements = await this.page.evaluateHandle((text) => {
        const labels = Array.from(document.querySelectorAll("label"));
        const matches: Element[] = [];

        for (const label of labels) {
          if (label.textContent && label.textContent.includes(text)) {
            // Try to find associated input via 'for' attribute
            const forAttr = label.getAttribute("for");
            if (forAttr) {
              const input = document.getElementById(forAttr);
              if (input) {
                matches.push(input);
                continue;
              }
            }

            // Try to find input inside label
            const input = label.querySelector("input, textarea, select");
            if (input) {
              matches.push(input);
            }
          }
        }

        return matches;
      }, labelText);

      // Convert to element handles
      const props = await elements.getProperties();
      const elementHandles: ElementHandle[] = [];
      for (const prop of props.values()) {
        const handle = prop.asElement();
        if (handle) {
          elementHandles.push(handle as ElementHandle<Element>);
        }
      }

      return this.applyFilters(elementHandles);
    }

    // For other selector types, use CSS selectors
    let cssSelector = this.buildCSSSelector();
    const elements = await this.page.$$(cssSelector);

    return this.applyFilters(elements);
  }

  private async applyFilters(
    elements: ElementHandle[]
  ): Promise<ElementHandle[]> {
    // Apply text filters
    if (this.filters.length === 0) {
      return elements;
    }

    const filtered: ElementHandle[] = [];
    for (const element of elements) {
      let matches = true;

      for (const filter of this.filters) {
        if (filter.hasText) {
          const text = await element.evaluate((el) => el.textContent || "");
          const hasText = filter.hasText;

          if (typeof hasText === "string") {
            if (!text.includes(hasText)) {
              matches = false;
              break;
            }
          } else if (hasText instanceof RegExp) {
            if (!hasText.test(text)) {
              matches = false;
              break;
            }
          }
        }
      }

      if (matches) {
        filtered.push(element);
      }
    }

    return filtered;
  }

  private buildCSSSelector(): string {
    switch (this.selector.type) {
      case "css":
        return this.selector.value as string;

      case "text":
        // Use XPath for text content matching
        const text = this.selector.value;
        if (typeof text === "string") {
          return `xpath///*[contains(text(), "${text}")]`;
        }
        // For RegExp, we'll need to filter in getAllElements
        return "*";

      case "label":
        return `xpath///label[contains(text(), "${this.selector.value}")]//following::input[1] | //input[@id=(//label[contains(text(), "${this.selector.value}")]/@for)]`;

      case "role":
        const role = this.selector.value as string;
        const name = this.selector.options?.name;
        if (name) {
          return `[role="${role}"][aria-label*="${name}"], [role="${role}"] [aria-label*="${name}"]`;
        }
        return `[role="${role}"]`;

      case "testId":
        return `[data-testid="${this.selector.value}"]`;

      case "placeholder":
        return `[placeholder="${this.selector.value}"]`;

      default:
        return "*";
    }
  }

  private clone(): ChromiumLocator {
    const newLocator = new ChromiumLocator(this.page, this.selector);
    newLocator.filters = [...this.filters];
    newLocator.index = this.index;
    newLocator.indexType = this.indexType;
    return newLocator;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private toString(): string {
    return `Locator(${this.selector.type}: ${this.selector.value})`;
  }
}
