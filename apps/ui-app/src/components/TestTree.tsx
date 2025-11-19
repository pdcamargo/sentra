import { useMemo } from 'react';
import type { TestEvent } from '../types/events';
import './TestTree.css';

interface TestTreeProps {
  events: TestEvent[];
  selectedTestId: string | null;
  onTestSelect: (testId: string | null) => void;
}

interface FileNode {
  filePath: string;
  fileId: string;
  tests: TestNode[];
  status: 'idle' | 'running' | 'passed' | 'failed';
}

interface TestNode {
  testId: string;
  testName: string;
  suitePath: string[];
  status: 'pending' | 'running' | 'passed' | 'failed' | 'skipped' | 'timeout';
  duration?: number;
}

export function TestTree({ events, selectedTestId, onTestSelect }: TestTreeProps) {
  const fileTree = useMemo(() => {
    const files = new Map<string, FileNode>();

    // Process file events
    events
      .filter((e) => e.type === 'file:start')
      .forEach((e) => {
        const event = e as any;
        files.set(event.fileId, {
          filePath: event.filePath,
          fileId: event.fileId,
          tests: [],
          status: 'running',
        });
      });

    // Process test events
    events
      .filter((e) => e.type === 'test:start')
      .forEach((e) => {
        const event = e as any;
        const file = files.get(event.fileId);
        if (file) {
          file.tests.push({
            testId: event.testId,
            testName: event.testName,
            suitePath: event.suitePath,
            status: 'running',
          });
        }
      });

    // Update test results
    events
      .filter((e) => e.type === 'test:end')
      .forEach((e) => {
        const event = e as any;
        for (const file of files.values()) {
          const test = file.tests.find((t) => t.testId === event.testId);
          if (test) {
            test.status = event.result.status;
            test.duration = event.result.duration;
          }
        }
      });

    // Update file status based on test results
    events
      .filter((e) => e.type === 'file:end')
      .forEach((e) => {
        const event = e as any;
        const file = files.get(event.fileId);
        if (file) {
          const hasFailed = file.tests.some(
            (t) => t.status === 'failed' || t.status === 'timeout'
          );
          file.status = hasFailed ? 'failed' : 'passed';
        }
      });

    return Array.from(files.values());
  }, [events]);

  const getFileName = (path: string) => {
    const parts = path.split('/');
    return parts[parts.length - 1];
  };

  const formatDuration = (ms?: number) => {
    if (!ms) return '';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'passed':
        return '✓';
      case 'failed':
      case 'timeout':
        return '✗';
      case 'skipped':
        return '⊘';
      case 'running':
        return '⏳';
      default:
        return '○';
    }
  };

  const getStatusClass = (status: string) => {
    switch (status) {
      case 'passed':
        return 'status-passed';
      case 'failed':
      case 'timeout':
        return 'status-failed';
      case 'skipped':
        return 'status-skipped';
      case 'running':
        return 'status-running';
      default:
        return 'status-pending';
    }
  };

  return (
    <div className="test-tree-container">
      {/* All Tests tab */}
      <div
        className={`all-tests-tab ${selectedTestId === null ? 'selected' : ''}`}
        onClick={() => onTestSelect(null)}
      >
        <span className="status-icon">📋</span>
        <span className="tab-name">All Tests</span>
      </div>

      {fileTree.length === 0 && (
        <div className="empty-state">No tests discovered yet...</div>
      )}
      {fileTree.map((file) => (
        <div key={file.fileId} className="file-node">
          <div className={`file-header ${getStatusClass(file.status)}`}>
            <span className="status-icon">{getStatusIcon(file.status)}</span>
            <span className="file-name">{getFileName(file.filePath)}</span>
            <span className="test-count">{file.tests.length} tests</span>
          </div>
          <div className="test-list">
            {file.tests.map((test) => (
              <div
                key={test.testId}
                className={`test-node ${getStatusClass(test.status)} ${
                  selectedTestId === test.testId ? 'selected' : ''
                }`}
                onClick={() => onTestSelect(test.testId)}
              >
                <span className="status-icon">{getStatusIcon(test.status)}</span>
                <span className="test-name">
                  {test.suitePath.length > 0
                    ? `${test.suitePath.join(' › ')} › ${test.testName}`
                    : test.testName}
                </span>
                {test.duration && (
                  <span className="test-duration">
                    {formatDuration(test.duration)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
