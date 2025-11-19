import { useMemo, useEffect, useRef } from 'react';
import type { TestEvent, CommandStartEvent, CommandEndEvent, AssertionStartEvent, AssertionEndEvent } from '../types/events';
import CommandDetails from './CommandDetails';
import AssertionDetails from './AssertionDetails';
import './CommandLog.css';

interface CommandLogProps {
  events: TestEvent[];
  selectedTestId: string | null;
}

interface CommandChainStep {
  startEvent: CommandStartEvent;
  endEvent?: CommandEndEvent;
}

interface CommandEntry {
  id: string;
  timestamp: number;
  testId?: string;
  testName?: string;
  type: 'command' | 'assertion' | 'console' | 'error';
  content: string;
  status?: 'running' | 'success' | 'failed';
  duration?: number;
  workerId?: string;
  startEvent?: CommandStartEvent | AssertionStartEvent;
  endEvent?: CommandEndEvent | AssertionEndEvent;
  commandChain?: CommandChainStep[];
}

export function CommandLog({ events, selectedTestId }: CommandLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Build test names map for display
  const testNames = useMemo(() => {
    const names = new Map<string, string>();
    events
      .filter((e) => e.type === 'test:start')
      .forEach((e) => {
        const event = e as any;
        names.set(event.testId, event.testName);
      });
    return names;
  }, [events]);

  const commandEntries = useMemo(() => {
    const entries: CommandEntry[] = [];
    const commandStatuses = new Map<string, { duration: number; error?: any }>();
    const processedCommands = new Set<string>();

    // Debug: Log all event types
    const eventTypes = events.map(e => e.type);
    const assertionEvents = events.filter(e => e.type === 'assertion:start' || e.type === 'assertion:end');
    console.log('All event types:', [...new Set(eventTypes)]);
    console.log('Assertion events:', assertionEvents.length);
    if (assertionEvents.length > 0) {
      console.log('Sample assertion event:', assertionEvents[0]);
    }

    // Build test names map
    const testNamesLocal = new Map<string, string>();
    events
      .filter((e) => e.type === 'test:start')
      .forEach((e) => {
        const event = e as any;
        testNamesLocal.set(event.testId, event.testName);
      });

    // Process command end events
    events
      .filter((e) => e.type === 'command:end')
      .forEach((e) => {
        const event = e as any;
        commandStatuses.set(event.commandId, {
          duration: event.duration,
          error: event.error,
        });
      });

    // Build command chains helper
    const buildCommandChain = (commandId: string): CommandChainStep[] => {
      const chain: CommandChainStep[] = [];
      const commandEvents = new Map<string, { start: CommandStartEvent; end?: CommandEndEvent }>();

      // Collect all command events
      events
        .filter((e) => e.type === 'command:start')
        .forEach((e) => {
          const event = e as CommandStartEvent;
          const endEvent = events.find(
            (ev) => ev.type === 'command:end' && (ev as CommandEndEvent).commandId === event.commandId
          ) as CommandEndEvent | undefined;
          commandEvents.set(event.commandId, { start: event, end: endEvent });
        });

      // Build chain from current command back to root
      let currentId: string | undefined = commandId;
      while (currentId) {
        const cmd = commandEvents.get(currentId);
        if (!cmd) break;

        chain.unshift({ startEvent: cmd.start, endEvent: cmd.end });
        currentId = cmd.start.parentCommandId;
      }

      return chain;
    };

    // Process command start events (only terminal commands in chains)
    events
      .filter((e) => e.type === 'command:start')
      .forEach((e) => {
        const event = e as CommandStartEvent;

        // Skip if this command has already been processed as part of a chain
        if (processedCommands.has(event.commandId)) return;

        // Check if this command is a child of another command (has parentCommandId)
        // If so, skip it - we only want to show terminal commands
        const isChildCommand = events.some(
          (ev) => ev.type === 'command:start' &&
          (ev as CommandStartEvent).parentCommandId === event.commandId
        );

        if (isChildCommand) {
          // Mark as processed but don't create entry
          processedCommands.add(event.commandId);
          return;
        }

        const endEvent = events.find(
          (ev) => ev.type === 'command:end' && (ev as CommandEndEvent).commandId === event.commandId
        ) as CommandEndEvent | undefined;

        const chain = buildCommandChain(event.commandId);

        // Mark all commands in chain as processed
        chain.forEach(step => processedCommands.add(step.startEvent.commandId));

        const commandStr = event.target
          ? `${event.target}.${event.command}(${event.args?.map((a: any) => JSON.stringify(a)).join(', ') || ''})`
          : `${event.command}(${event.args?.map((a: any) => JSON.stringify(a)).join(', ') || ''})`;

        entries.push({
          id: event.commandId,
          timestamp: event.timestamp,
          testId: event.testId,
          testName: testNamesLocal.get(event.testId),
          type: 'command',
          content: commandStr,
          status: endEvent?.error ? 'failed' : endEvent ? 'success' : 'running',
          duration: endEvent?.duration,
          workerId: event.workerId,
          startEvent: event,
          endEvent: endEvent,
          commandChain: chain.length > 1 ? chain : undefined,
        });
      });

    // Process assertions
    events
      .filter((e) => e.type === 'assertion:start')
      .forEach((e) => {
        const event = e as AssertionStartEvent;
        const endEvent = events.find(
          (ev) => ev.type === 'assertion:end' && (ev as AssertionEndEvent).assertionId === event.assertionId
        ) as AssertionEndEvent | undefined;

        const negatedStr = event.negated ? '.not' : '';
        entries.push({
          id: event.assertionId,
          timestamp: event.timestamp,
          testId: event.testId,
          testName: testNamesLocal.get(event.testId),
          type: 'assertion',
          content: `expect(${event.target})${negatedStr}.${event.matcher}(${JSON.stringify(event.expected)})`,
          status: endEvent?.passed ? 'success' : endEvent ? 'failed' : 'running',
          duration: endEvent?.duration,
          workerId: event.workerId,
          startEvent: event,
          endEvent: endEvent,
        });
      });

    // Process console events
    events
      .filter((e) => e.type === 'console')
      .forEach((e) => {
        const event = e as any;
        entries.push({
          id: event.id,
          timestamp: event.timestamp,
          testId: event.testId,
          testName: testNamesLocal.get(event.testId),
          type: 'console',
          content: `[${event.level}] ${event.message}`,
          workerId: event.workerId,
        });
      });

    // Process page errors
    events
      .filter((e) => e.type === 'page:error')
      .forEach((e) => {
        const event = e as any;
        entries.push({
          id: event.id,
          timestamp: event.timestamp,
          testId: event.testId,
          testName: testNamesLocal.get(event.testId),
          type: 'error',
          content: event.error.message,
          status: 'failed',
          workerId: event.workerId,
        });
      });

    // Sort by timestamp
    const sorted = entries.sort((a, b) => a.timestamp - b.timestamp);

    // Debug: Log assertion entries
    const assertions = sorted.filter(e => e.type === 'assertion');
    if (assertions.length > 0) {
      console.log('Assertion entries:', assertions);
    }

    return sorted;
  }, [events]);

  // Filter entries based on selected test
  const filteredEntries = useMemo(() => {
    if (selectedTestId === null) {
      return commandEntries;
    }
    return commandEntries.filter((entry) => entry.testId === selectedTestId);
  }, [commandEntries, selectedTestId]);

  // Auto-scroll to bottom when new entries arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filteredEntries.length]);

  const formatDuration = (ms?: number) => {
    if (!ms) return '';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const timeStr = date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const ms = date.getMilliseconds().toString().padStart(3, '0');
    return `${timeStr}.${ms}`;
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'command':
        return '▶';
      case 'assertion':
        return '✓';
      case 'console':
        return '◉';
      case 'error':
        return '✗';
      default:
        return '•';
    }
  };

  const getStatusClass = (status?: string) => {
    switch (status) {
      case 'success':
        return 'entry-success';
      case 'failed':
        return 'entry-failed';
      case 'running':
        return 'entry-running';
      default:
        return '';
    }
  };

  const selectedTestName = selectedTestId ? testNames.get(selectedTestId) : null;

  return (
    <>
      {selectedTestId && selectedTestName && (
        <div style={{
          padding: '8px 16px',
          backgroundColor: '#094771',
          borderBottom: '2px solid #4fc1ff',
          fontWeight: 500,
          fontSize: '13px',
        }}>
          Viewing logs for: {selectedTestName}
        </div>
      )}
      <div className="command-log-container" ref={scrollRef}>
        {filteredEntries.length === 0 && (
          <div className="empty-state">
            {commandEntries.length === 0
              ? 'Waiting for test execution...'
              : 'No logs for selected test'}
          </div>
        )}
        {filteredEntries.map((entry) => {
        // Use CommandDetails for commands and assertions with rich data
        if (entry.type === 'command' && entry.startEvent && entry.startEvent.type === 'command:start') {
          return (
            <div key={entry.id} className="log-entry-wrapper">
              <div className="entry-context">
                <span className="entry-timestamp">{formatTime(entry.timestamp)}</span>
                {entry.workerId && (
                  <span className="entry-worker">[{entry.workerId}]</span>
                )}
                {entry.testName && (
                  <span className="entry-test">{entry.testName}</span>
                )}
              </div>
              <CommandDetails
                startEvent={entry.startEvent as CommandStartEvent}
                endEvent={entry.endEvent as CommandEndEvent | undefined}
                commandChain={entry.commandChain}
              />
            </div>
          );
        }

        // Use AssertionDetails for assertions
        if (entry.type === 'assertion' && entry.startEvent && entry.startEvent.type === 'assertion:start') {
          return (
            <div key={entry.id} className="log-entry-wrapper">
              <div className="entry-context">
                <span className="entry-timestamp">{formatTime(entry.timestamp)}</span>
                {entry.workerId && (
                  <span className="entry-worker">[{entry.workerId}]</span>
                )}
                {entry.testName && (
                  <span className="entry-test">{entry.testName}</span>
                )}
              </div>
              <AssertionDetails
                startEvent={entry.startEvent as AssertionStartEvent}
                endEvent={entry.endEvent as AssertionEndEvent | undefined}
              />
            </div>
          );
        }

        // Render console and error entries as simple log entries
        return (
          <div key={entry.id} className={`log-entry ${getStatusClass(entry.status)}`}>
            <div className="entry-header">
              <span className="entry-type">{getTypeIcon(entry.type)}</span>
              <span className="entry-timestamp">{formatTime(entry.timestamp)}</span>
              {entry.workerId && (
                <span className="entry-worker">[{entry.workerId}]</span>
              )}
              {entry.testName && (
                <span className="entry-test">{entry.testName}</span>
              )}
              {entry.duration && (
                <span className="entry-duration">{formatDuration(entry.duration)}</span>
              )}
            </div>
            <div className="entry-content">{entry.content}</div>
          </div>
        );
      })}
      </div>
    </>
  );
}
