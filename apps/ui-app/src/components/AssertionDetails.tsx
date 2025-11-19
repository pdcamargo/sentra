import React, { useState } from 'react';
import type { AssertionStartEvent, AssertionEndEvent, SerializedElement } from '../types/events';
import './AssertionDetails.css';

interface AssertionDetailsProps {
  startEvent: AssertionStartEvent;
  endEvent?: AssertionEndEvent;
}

const AssertionDetails: React.FC<AssertionDetailsProps> = ({ startEvent, endEvent }) => {
  const failed = endEvent && !endEvent.passed;
  // Auto-expand failed assertions
  const [isExpanded, setIsExpanded] = useState(failed);

  const getAssertionSignature = (): string => {
    const negatedStr = startEvent.negated ? '.not' : '';
    const expectedStr = typeof startEvent.expected === 'string'
      ? `"${startEvent.expected}"`
      : JSON.stringify(startEvent.expected);

    return `expect(${startEvent.target})${negatedStr}.${startEvent.matcher}(${expectedStr})`;
  };

  const renderElement = (element: SerializedElement, label: string) => {
    const coords = element.boundingBox
      ? `📍 (${Math.round(element.boundingBox.x)}, ${Math.round(element.boundingBox.y)})${Math.round(element.boundingBox.width)}×${Math.round(element.boundingBox.height)}`
      : '';

    return (
      <div className="assertion-element">
        <div className="element-label">{label}:</div>
        <div className="element-preview">
          <code className="element-tag">&lt;{element.tag}&gt;</code>
          {Object.entries(element.attributes).map(([key, value]) => (
            <div key={key} className="element-attr">
              {key}="{value}"
            </div>
          ))}
          {coords && <div className="element-coords">{coords}</div>}
          {element.isVisible && <div className="element-visible">👁 Visible</div>}
          {!element.isVisible && <div className="element-hidden">🚫 Hidden</div>}
        </div>
        {element.html && isExpanded && (
          <details className="element-html">
            <summary>HTML</summary>
            <pre><code>{element.html}</code></pre>
          </details>
        )}
      </div>
    );
  };

  const getHumanReadableAssertion = () => {
    const matcher = startEvent.matcher;
    const actual = endEvent?.actual;
    const expected = startEvent.expected;
    const negated = startEvent.negated;
    const errorMessage = endEvent?.error?.message || endEvent?.reason || '';

    // Helper to format values
    const formatValue = (val: any): string => {
      if (typeof val === 'string') return `"${val}"`;
      if (typeof val === 'boolean') return val ? 'visible/true' : 'hidden/false';
      return JSON.stringify(val);
    };

    // Build human-readable descriptions based on matcher
    let actualDesc = '';
    let expectedDesc = '';

    // Try to extract information from error message if actual value is not available
    if (actual === undefined && errorMessage) {
      // Error messages from matchers typically contain useful info
      // For example: "Expected element to be visible" or "Expected element not to be visible"
      switch (matcher) {
        case 'toBeVisible':
          // If the error says "not to be visible", that means the element WAS visible
          if (errorMessage.includes('not to be visible')) {
            actualDesc = 'Element IS visible';
            expectedDesc = 'Element to NOT be visible';
          } else {
            actualDesc = 'Element is NOT visible';
            expectedDesc = 'Element to be visible';
          }
          break;
        case 'toBeHidden':
          if (errorMessage.includes('not to be hidden')) {
            actualDesc = 'Element is NOT hidden (visible)';
            expectedDesc = 'Element to NOT be hidden';
          } else {
            actualDesc = 'Element IS hidden';
            expectedDesc = 'Element to be hidden';
          }
          break;
        default:
          // Fall back to showing the error message itself
          actualDesc = errorMessage;
          expectedDesc = negated ? `NOT ${formatValue(expected)}` : formatValue(expected);
      }
    } else {
      // Use actual values when available
      switch (matcher) {
        case 'toBeVisible':
          actualDesc = actual ? 'Element IS visible' : 'Element is NOT visible';
          expectedDesc = negated ? 'Element to NOT be visible' : 'Element to be visible';
          break;
        case 'toBeHidden':
          actualDesc = actual ? 'Element IS visible' : 'Element is NOT visible';
          expectedDesc = negated ? 'Element to be visible' : 'Element to NOT be visible';
          break;
        case 'toHaveText':
          actualDesc = `Text content: ${formatValue(actual)}`;
          expectedDesc = negated ? `NOT to contain: ${formatValue(expected)}` : `To contain: ${formatValue(expected)}`;
          break;
        case 'toHaveValue':
          actualDesc = `Value: ${formatValue(actual)}`;
          expectedDesc = negated ? `NOT to equal: ${formatValue(expected)}` : `To equal: ${formatValue(expected)}`;
          break;
        case 'toHaveCount':
          actualDesc = `Count: ${actual}`;
          expectedDesc = negated ? `NOT to be: ${expected}` : `To be: ${expected}`;
          break;
        case 'toExistInDom':
          actualDesc = actual ? 'Element EXISTS in DOM' : 'Element does NOT exist in DOM';
          expectedDesc = negated ? 'Element to NOT exist' : 'Element to exist';
          break;
        default:
          actualDesc = formatValue(actual);
          expectedDesc = negated ? `NOT ${formatValue(expected)}` : formatValue(expected);
      }
    }

    return { actualDesc, expectedDesc };
  };

  const renderActualValue = () => {
    if (!endEvent) return null;

    if (endEvent.actualElement) {
      return renderElement(endEvent.actualElement, 'Actual Element');
    }

    if (endEvent.actual !== undefined) {
      const { actualDesc } = getHumanReadableAssertion();
      return (
        <div className="assertion-value assertion-actual">
          <div className="value-label">Actual:</div>
          <div className="value-content">
            <code>{actualDesc}</code>
          </div>
        </div>
      );
    }

    return null;
  };

  const renderExpectedValue = () => {
    const { expectedDesc } = getHumanReadableAssertion();

    return (
      <div className="assertion-value assertion-expected">
        <div className="value-label">Expected:</div>
        <div className="value-content">
          <code>{expectedDesc}</code>
        </div>
      </div>
    );
  };

  return (
    <div className={`assertion-details ${failed ? 'assertion-failed' : 'assertion-passed'}`}>
      <div className="assertion-header" onClick={() => setIsExpanded(!isExpanded)}>
        <span className={`assertion-icon ${failed ? 'icon-failed' : 'icon-passed'}`}>
          {failed ? '✗' : '✓'}
        </span>
        <div className="assertion-header-content">
          <span className="assertion-signature">{getAssertionSignature()}</span>
          {failed && !isExpanded && endEvent?.reason && (
            <span className="assertion-failure-hint">— {endEvent.reason}</span>
          )}
        </div>
        {endEvent && (
          <span className="assertion-duration">{endEvent.duration}ms</span>
        )}
        <span className="assertion-expand">{isExpanded ? '▼' : '▶'}</span>
      </div>

      {isExpanded && (
        <div className="assertion-body">
          {renderExpectedValue()}
          {renderActualValue()}

          {startEvent.targetElement && renderElement(startEvent.targetElement, 'Target Element')}

          {failed && endEvent?.error && (
            <div className="assertion-error">
              <strong>Error Details:</strong> {endEvent.error.message}
              {endEvent.error.stack && (
                <details className="error-stack">
                  <summary>Stack trace</summary>
                  <pre>{endEvent.error.stack}</pre>
                </details>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AssertionDetails;
