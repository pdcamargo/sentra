/**
 * Utilities for serializing command return values for rich UI display
 */

import type { ElementHandle } from 'puppeteer-core';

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

export interface SerializedElements {
  count: number;
  items: Array<{
    index: number;
    tag: string;
    html: string;
    innerText: string;
    textContent: string;
    attributes: Record<string, string>;
    isVisible: boolean;
  }>;
  truncated: boolean;
}

export interface SerializedResult {
  type: 'element' | 'elements' | 'primitive' | 'void' | 'object';
  element?: SerializedElement;
  elements?: SerializedElements['items'];
  elementCount?: number;
  truncated?: boolean;
  primitive?: string | number | boolean | null;
  object?: any;
}

const MAX_ELEMENTS = 50; // Limit array serialization
const MAX_HTML_LENGTH = 5000; // Limit HTML size

/**
 * Serialize a single Puppeteer ElementHandle
 */
export async function serializeElement(
  element: ElementHandle<Element>
): Promise<SerializedElement> {
  try {
    const [tag, html, innerText, textContent, attributes, boundingBox] =
      await Promise.all([
        element.evaluate((el) => el.tagName.toLowerCase()),
        element.evaluate((el) => {
          const html = el.outerHTML;
          return html.length > 5000
            ? html.substring(0, 5000) + '...[truncated]'
            : html;
        }),
        element.evaluate((el) => (el as HTMLElement).innerText || ''),
        element.evaluate((el) => el.textContent || ''),
        element.evaluate((el) => {
          const attrs: Record<string, string> = {};
          for (const attr of el.attributes) {
            attrs[attr.name] = attr.value;
          }
          return attrs;
        }),
        element.boundingBox().catch(() => null),
      ]);

    // Get computed styles and visibility in one evaluate call
    const { styles, isVisible } = await element.evaluate((el) => {
      const computed = window.getComputedStyle(el);

      // Check visibility
      let visible = true;
      if (!el.isConnected) visible = false;
      if (computed.display === "none") visible = false;
      if (computed.visibility === "hidden") visible = false;
      if (computed.opacity === "0") visible = false;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) visible = false;

      return {
        styles: {
          display: computed.display,
          visibility: computed.visibility,
          opacity: computed.opacity,
          position: computed.position,
          zIndex: computed.zIndex,
        },
        isVisible: visible,
      };
    });

    return {
      tag,
      html,
      innerText,
      textContent,
      attributes,
      boundingBox: boundingBox || undefined,
      isVisible,
      styles,
    };
  } catch (error) {
    console.error('[SERIALIZE] Error serializing element:', error);
    // Element might be detached or invalid
    return {
      tag: 'unknown',
      html: '<element detached or invalid>',
      innerText: '',
      textContent: '',
      attributes: {},
      isVisible: false,
    };
  }
}

/**
 * Serialize an array of ElementHandles
 */
export async function serializeElementArray(
  elements: ElementHandle<Element>[]
): Promise<SerializedElements> {
  const count = elements.length;
  const truncated = count > MAX_ELEMENTS;
  const elementsToSerialize = elements.slice(0, MAX_ELEMENTS);

  const items = await Promise.all(
    elementsToSerialize.map(async (el, index) => {
      try {
        const [tag, html, innerText, textContent, attributes] = await Promise.all([
          el.evaluate((el) => el.tagName.toLowerCase()),
          el.evaluate((el) => {
            const html = el.outerHTML;
            return html.length > 1000
              ? html.substring(0, 1000) + '...[truncated]'
              : html;
          }),
          el.evaluate((el) => (el as HTMLElement).innerText || ''),
          el.evaluate((el) => el.textContent || ''),
          el.evaluate((el) => {
            const attrs: Record<string, string> = {};
            for (const attr of el.attributes) {
              attrs[attr.name] = attr.value;
            }
            return attrs;
          }),
        ]);

        // Check visibility
        const isVisible = await el.evaluate((el) => {
          if (!el.isConnected) return false;
          const computed = window.getComputedStyle(el);
          if (computed.display === "none") return false;
          if (computed.visibility === "hidden") return false;
          if (computed.opacity === "0") return false;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          return true;
        });

        return {
          index,
          tag,
          html,
          innerText,
          textContent,
          attributes,
          isVisible,
        };
      } catch (error) {
        console.error(`[SERIALIZE] Error serializing element at index ${index}:`, error);
        return {
          index,
          tag: 'unknown',
          html: '<element detached>',
          innerText: '',
          textContent: '',
          attributes: {},
          isVisible: false,
        };
      }
    })
  );

  return {
    count,
    items,
    truncated,
  };
}

/**
 * Serialize any return value from a command
 */
export async function serializeReturnValue(value: any): Promise<SerializedResult> {
  // Void/undefined
  if (value === undefined || value === null) {
    return { type: 'void' };
  }

  // Primitive types
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return {
      type: 'primitive',
      primitive: value,
    };
  }

  // Single ElementHandle
  if (value && typeof value === 'object' && 'evaluate' in value && !Array.isArray(value)) {
    try {
      const element = await serializeElement(value as ElementHandle<Element>);
      return {
        type: 'element',
        element,
      };
    } catch (error) {
      return {
        type: 'object',
        object: '<invalid element>',
      };
    }
  }

  // Array of ElementHandles
  if (
    Array.isArray(value) &&
    value.length > 0 &&
    value[0] &&
    typeof value[0] === 'object' &&
    'evaluate' in value[0]
  ) {
    try {
      const serialized = await serializeElementArray(value as ElementHandle<Element>[]);
      return {
        type: 'elements',
        elements: serialized.items,
        elementCount: serialized.count,
        truncated: serialized.truncated,
      };
    } catch (error) {
      return {
        type: 'object',
        object: `<array of ${value.length} elements>`,
      };
    }
  }

  // Plain array
  if (Array.isArray(value)) {
    return {
      type: 'object',
      object: value,
    };
  }

  // Other objects
  try {
    return {
      type: 'object',
      object: JSON.parse(JSON.stringify(value)),
    };
  } catch (error) {
    return {
      type: 'object',
      object: String(value),
    };
  }
}
