import React, { useState } from 'react';
import type { CommandStartEvent, CommandEndEvent, SerializedResult, SerializedElement } from '../types/events';

interface CommandChainStep {
  startEvent: CommandStartEvent;
  endEvent?: CommandEndEvent;
}

interface CommandDetailsProps {
  startEvent: CommandStartEvent;
  endEvent?: CommandEndEvent;
  commandChain?: CommandChainStep[];
}

const CommandDetails: React.FC<CommandDetailsProps> = ({ startEvent, endEvent, commandChain }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  console.log('[UI] CommandDetails render:', {
    command: startEvent.command,
    hasTargetElements: !!startEvent.targetElements,
    targetElements: startEvent.targetElements,
    hasChain: !!commandChain,
  });

  const formatArgs = (args: any[]): string => {
    return args.map(arg => {
      if (typeof arg === 'string') return `"${arg}"`;
      if (arg instanceof RegExp) return arg.toString();
      return JSON.stringify(arg);
    }).join(', ');
  };

  const getCommandSignature = (): string => {
    const args = startEvent.args && startEvent.args.length > 0
      ? `(${formatArgs(startEvent.args)})`
      : '()';

    if (startEvent.target) {
      return `${startEvent.target}.${startEvent.command}${args}`;
    }
    return `${startEvent.command}${args}`;
  };

  const buildChainSignature = (): string => {
    if (!commandChain || commandChain.length === 0) {
      return getCommandSignature();
    }

    return commandChain.map((step, index) => {
      const args = step.startEvent.args && step.startEvent.args.length > 0
        ? `(${formatArgs(step.startEvent.args)})`
        : '()';

      if (index === 0) {
        // First command might have a target (like 'page')
        return step.startEvent.target
          ? `${step.startEvent.target}.${step.startEvent.command}${args}`
          : `${step.startEvent.command}${args}`;
      } else {
        // Subsequent commands are chained with dot notation
        return `.${step.startEvent.command}${args}`;
      }
    }).join('');
  };

  // Parse target into chain steps for display
  const parseTargetChain = (): { method: string; args: string }[] => {
    if (!startEvent.target) return [];

    const steps: { method: string; args: string }[] = [];

    // Match patterns like: getByLabel("text"), queryAll(".selector"), at(0), etc.
    const methodRegex = /(\w+)\(([^)]*)\)/g;
    let match;

    while ((match = methodRegex.exec(startEvent.target)) !== null) {
      steps.push({
        method: match[1],
        args: match[2],
      });
    }

    return steps;
  };

  const renderChainStep = (step: CommandChainStep, index: number, isLast: boolean): React.ReactNode => {
    const args = step.startEvent.args && step.startEvent.args.length > 0
      ? `(${formatArgs(step.startEvent.args)})`
      : '()';

    const stepSignature = index === 0 && step.startEvent.target
      ? `${step.startEvent.target}.${step.startEvent.command}${args}`
      : `.${step.startEvent.command}${args}`;

    return (
      <div key={step.startEvent.commandId} className={`chain-step ${isLast ? 'chain-step-final' : ''}`}>
        <div className="chain-step-header">
          <div className="chain-step-connector">
            {index > 0 && <div className="chain-line"></div>}
            <div className="chain-bullet"></div>
          </div>
          <div className="chain-step-signature">
            <code>{index === 0 ? stepSignature : stepSignature}</code>
          </div>
          {step.endEvent && (
            <div className="chain-step-duration">{step.endEvent.duration}ms</div>
          )}
        </div>
        {step.endEvent?.result && (
          <div className="chain-step-result">
            {renderResult(step.endEvent.result)}
          </div>
        )}
      </div>
    );
  };

  const renderElementPreview = (element: SerializedElement, index?: number): React.ReactNode => {
    return (
      <div className="element-preview" key={index}>
        {index !== undefined && (
          <div className="element-index">
            <span className="index-badge">[{index}]</span>
          </div>
        )}
        <div className="element-info">
          <div className="element-tag">&lt;{element.tag}&gt;</div>
          <div className="element-attributes">
            {Object.entries(element.attributes).slice(0, 3).map(([key, value]) => (
              <span key={key} className="attribute">
                {key}="{value.substring(0, 30)}{value.length > 30 ? '...' : ''}"
              </span>
            ))}
          </div>
          {element.innerText && (
            <div className="element-text">
              {element.innerText.substring(0, 100)}
              {element.innerText.length > 100 ? '...' : ''}
            </div>
          )}
          {element.boundingBox && (
            <div className="element-position">
              📍 ({Math.round(element.boundingBox.x)}, {Math.round(element.boundingBox.y)})
              {Math.round(element.boundingBox.width)}×{Math.round(element.boundingBox.height)}
            </div>
          )}
          <div className="element-visibility">
            {element.isVisible ? '👁 Visible' : '🚫 Hidden'}
          </div>
        </div>
        <details className="element-html-details">
          <summary>View HTML</summary>
          <pre className="element-html">{element.html}</pre>
        </details>
      </div>
    );
  };

  const renderResult = (result: SerializedResult): React.ReactNode => {
    switch (result.type) {
      case 'element':
        return result.element ? (
          <div className="result-section">
            <div className="result-label">Returned Element:</div>
            {renderElementPreview(result.element)}
          </div>
        ) : null;

      case 'elements':
        return (
          <div className="result-section">
            <div className="result-label">
              Found Elements: {result.elementCount || 0}
              {result.truncated && <span className="truncated-badge"> (showing first 50)</span>}
            </div>
            <div className="elements-list">
              {result.elements?.map((el, idx) => (
                <div className="element-preview-compact" key={idx}>
                  <span className="index-badge">[{el.index}]</span>
                  <span className="element-tag">&lt;{el.tag}&gt;</span>
                  {el.attributes.class && (
                    <span className="element-class">.{el.attributes.class.split(' ')[0]}</span>
                  )}
                  {el.attributes.id && (
                    <span className="element-id">#{el.attributes.id}</span>
                  )}
                  <span className="element-text-preview">
                    {el.innerText.substring(0, 50)}
                    {el.innerText.length > 50 ? '...' : ''}
                  </span>
                  {!el.isVisible && <span className="hidden-indicator">🚫</span>}
                </div>
              ))}
            </div>
          </div>
        );

      case 'primitive':
        return (
          <div className="result-section">
            <div className="result-label">Returned Value:</div>
            <div className="result-primitive">
              {typeof result.primitive === 'string'
                ? `"${result.primitive}"`
                : String(result.primitive)}
            </div>
          </div>
        );

      case 'void':
        return (
          <div className="result-section">
            <div className="result-label">Action completed (no return value)</div>
          </div>
        );

      case 'object':
        return (
          <div className="result-section">
            <div className="result-label">Returned Object:</div>
            <pre className="result-object">{JSON.stringify(result.object, null, 2)}</pre>
          </div>
        );

      default:
        return null;
    }
  };

  const isRunning = !endEvent;
  const hasError = endEvent?.error;
  const duration = endEvent?.duration;

  return (
    <div className={`command-details ${isExpanded ? 'expanded' : ''} ${hasError ? 'error' : ''} ${isRunning ? 'running' : ''}`}>
      <div className="command-header" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="command-expand-icon">
          {isExpanded ? '▼' : '▶'}
        </div>

        <div className="command-signature">
          {buildChainSignature()}
        </div>

        {isRunning && (
          <div className="command-spinner">⏳</div>
        )}

        {duration !== undefined && (
          <div className="command-duration">{duration}ms</div>
        )}

        {hasError && (
          <div className="command-error-badge">✗</div>
        )}

        {!hasError && !isRunning && (
          <div className="command-success-badge">✓</div>
        )}
      </div>

      {isExpanded && (
        <div className="command-body">
          {commandChain && commandChain.length > 1 ? (
            <div className="command-chain">
              <div className="chain-header">Command Chain Execution:</div>
              {commandChain.map((step, index) =>
                renderChainStep(step, index, index === commandChain.length - 1)
              )}
            </div>
          ) : (() => {
            const targetSteps = parseTargetChain();
            const hasChain = targetSteps.length > 0;

            return hasChain ? (
              <div className="command-chain">
                <div className="chain-header">Command Chain:</div>
                {/* Render parsed target steps */}
                {targetSteps.map((step, index) => (
                  <div key={index} className="chain-step">
                    <div className="chain-step-header">
                      <div className="chain-step-connector">
                        {index > 0 && <div className="chain-line"></div>}
                        <div className="chain-bullet"></div>
                      </div>
                      <div className="chain-step-signature">
                        <code>
                          {index === 0 ? `${step.method}(${step.args})` : `.${step.method}(${step.args})`}
                        </code>
                      </div>
                    </div>
                    {/* Show target elements at the first step (what queryAll/getByLabel found) */}
                    {index === 0 && startEvent.targetElements && (
                      <div className="chain-step-result">
                        {(() => {
                          const target = startEvent.targetElements;
                          if ('tag' in target) {
                            // Single element - show full HTML preview
                            return (
                              <>
                                <div className="result-label">Found Element:</div>
                                {renderElementPreview(target as SerializedElement)}
                              </>
                            );
                          } else if ('elements' in target) {
                            // Multiple elements - show all found elements
                            return (
                              <div className="result-section">
                                <div className="result-label">
                                  Found {target.elementCount || 0} Element{(target.elementCount || 0) !== 1 ? 's' : ''}
                                  {target.truncated && <span className="truncated-badge"> (showing first 50)</span>}
                                </div>
                                <div className="elements-list">
                                  {target.elements?.map((el, idx) => (
                                    <details key={idx} className="element-preview" open={idx === 0}>
                                      <summary style={{ cursor: 'pointer', marginBottom: '8px' }}>
                                        <span className="index-badge">[{el.index}]</span>
                                        <span className="element-tag">&lt;{el.tag}&gt;</span>
                                        {el.attributes.class && (
                                          <span className="element-class"> .{el.attributes.class.split(' ')[0]}</span>
                                        )}
                                        {el.attributes.id && (
                                          <span className="element-id"> #{el.attributes.id}</span>
                                        )}
                                        <span className="element-text-preview">
                                          {' '}{el.innerText.substring(0, 30)}
                                          {el.innerText.length > 30 ? '...' : ''}
                                        </span>
                                        {!el.isVisible && <span className="hidden-indicator"> 🚫</span>}
                                      </summary>
                                      <div style={{ marginLeft: '20px' }}>
                                        {renderElementPreview({
                                          tag: el.tag,
                                          html: el.html,
                                          innerText: el.innerText,
                                          textContent: el.textContent,
                                          attributes: el.attributes,
                                          isVisible: el.isVisible,
                                        } as SerializedElement)}
                                      </div>
                                    </details>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    )}
                  </div>
                ))}
                {/* Final command step */}
                <div className="chain-step chain-step-final">
                  <div className="chain-step-header">
                    <div className="chain-step-connector">
                      <div className="chain-line"></div>
                      <div className="chain-bullet"></div>
                    </div>
                    <div className="chain-step-signature">
                      <code>
                        .{startEvent.command}({startEvent.args && startEvent.args.length > 0 ? formatArgs(startEvent.args) : ''})
                      </code>
                    </div>
                    {endEvent && (
                      <div className="chain-step-duration">{endEvent.duration}ms</div>
                    )}
                  </div>
                  {endEvent?.result && (
                    <div className="chain-step-result">
                      {renderResult(endEvent.result)}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Show target elements if they exist */}
                {startEvent.targetElements && (() => {
                  const target = startEvent.targetElements;
                  if ('tag' in target) {
                    // Single element
                    return (
                      <div className="result-section">
                        <div className="result-label">Target Element:</div>
                        {renderElementPreview(target as SerializedElement)}
                      </div>
                    );
                  } else if ('elements' in target) {
                    // Multiple elements
                    return (
                      <div className="result-section">
                        <div className="result-label">
                          Found {target.elementCount || 0} Element{(target.elementCount || 0) !== 1 ? 's' : ''}
                          {target.truncated && <span className="truncated-badge"> (showing first 50)</span>}
                        </div>
                        <div className="elements-list">
                          {target.elements?.map((el, idx) => (
                            <details key={idx} className="element-preview" open={idx === 0}>
                              <summary style={{ cursor: 'pointer', marginBottom: '8px' }}>
                                <span className="index-badge">[{el.index}]</span>
                                <span className="element-tag">&lt;{el.tag}&gt;</span>
                                {el.attributes.class && (
                                  <span className="element-class"> .{el.attributes.class.split(' ')[0]}</span>
                                )}
                                {el.attributes.id && (
                                  <span className="element-id"> #{el.attributes.id}</span>
                                )}
                                <span className="element-text-preview">
                                  {' '}{el.innerText.substring(0, 30)}
                                  {el.innerText.length > 30 ? '...' : ''}
                                </span>
                                {!el.isVisible && <span className="hidden-indicator"> 🚫</span>}
                              </summary>
                              <div style={{ marginLeft: '20px' }}>
                                {renderElementPreview({
                                  tag: el.tag,
                                  html: el.html,
                                  innerText: el.innerText,
                                  textContent: el.textContent,
                                  attributes: el.attributes,
                                  isVisible: el.isVisible,
                                } as SerializedElement)}
                              </div>
                            </details>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* Show command result if it exists */}
                {endEvent?.result && renderResult(endEvent.result)}
              </>
            );
          })()}

          {hasError && endEvent?.error && (
            <div className="command-error">
              <div className="error-name">{endEvent.error.name}</div>
              <div className="error-message">{endEvent.error.message}</div>
              {endEvent.error.stack && (
                <details className="error-stack-details">
                  <summary>Stack Trace</summary>
                  <pre className="error-stack">{endEvent.error.stack}</pre>
                </details>
              )}
            </div>
          )}

          {isRunning && (
            <div className="command-running-message">
              Command is currently executing...
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CommandDetails;
