import { useState, useEffect, useCallback, useRef } from 'react';
import type { TestEvent } from '../types/events';

interface UseWebSocketReturn {
  connected: boolean;
  events: TestEvent[];
  stats: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    skippedTests: number;
    totalFiles: number;
    duration: number;
  };
  workers: Map<string, {
    id: string;
    status: 'idle' | 'running';
    currentFile?: string;
    currentTest?: string;
  }>;
}

export function useWebSocket(url: string): UseWebSocketReturn {
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<TestEvent[]>([]);
  const [stats, setStats] = useState({
    totalTests: 0,
    passedTests: 0,
    failedTests: 0,
    skippedTests: 0,
    totalFiles: 0,
    duration: 0,
  });
  const [workers, setWorkers] = useState(new Map());
  const wsRef = useRef<WebSocket | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    const ws = new WebSocket(url);

    ws.onopen = () => {
      console.log('[WebSocket] Connected');
      setConnected(true);
    };

    ws.onclose = () => {
      console.log('[WebSocket] Disconnected');
      setConnected(false);
      // Auto-reconnect after 2 seconds
      setTimeout(connect, 2000);
    };

    ws.onerror = (error) => {
      console.error('[WebSocket] Error:', error);
    };

    ws.onmessage = (message) => {
      try {
        const data = JSON.parse(message.data);

        if (data.type === 'history') {
          // Initial event history
          setEvents(data.events);
          updateStatsFromEvents(data.events);
        } else if (data.type === 'stats') {
          // Stats update
          setStats(data.stats);
        } else {
          // Single event
          const event = data as TestEvent;
          setEvents((prev) => [...prev, event]);
          updateStatsFromEvent(event);
          updateWorkerState(event);
        }
      } catch (error) {
        console.error('[WebSocket] Failed to parse message:', error);
      }
    };

    wsRef.current = ws;
  }, [url]);

  const updateStatsFromEvents = (allEvents: TestEvent[]) => {
    const runEnd = allEvents.find((e) => e.type === 'run:end') as any;
    if (runEnd) {
      setStats({
        totalTests: runEnd.totalTests,
        passedTests: runEnd.passedTests,
        failedTests: runEnd.failedTests,
        skippedTests: runEnd.skippedTests,
        totalFiles: allEvents.filter((e) => e.type === 'file:start').length,
        duration: runEnd.duration,
      });
    }
  };

  const updateStatsFromEvent = (event: TestEvent) => {
    if (event.type === 'run:end') {
      setStats({
        totalTests: event.totalTests,
        passedTests: event.passedTests,
        failedTests: event.failedTests,
        skippedTests: event.skippedTests,
        totalFiles: stats.totalFiles,
        duration: event.duration,
      });
    } else if (event.type === 'run:start') {
      setStats({
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        skippedTests: 0,
        totalFiles: event.totalFiles,
        duration: 0,
      });
    } else if (event.type === 'test:end') {
      setStats((prev) => {
        const status = event.result?.status;
        const testDuration = event.result?.duration || 0;

        return {
          ...prev,
          totalTests: prev.totalTests + 1,
          passedTests: prev.passedTests + (status === 'passed' ? 1 : 0),
          failedTests: prev.failedTests + (status === 'failed' || status === 'timeout' ? 1 : 0),
          skippedTests: prev.skippedTests + (status === 'skipped' ? 1 : 0),
          duration: prev.duration + testDuration,
        };
      });
    }
  };

  const updateWorkerState = (event: TestEvent) => {
    if (!event.workerId) return;

    setWorkers((prev) => {
      const newWorkers = new Map(prev);
      const worker = newWorkers.get(event.workerId!) || {
        id: event.workerId!,
        status: 'idle' as const,
      };

      if (event.type === 'file:start') {
        worker.status = 'running';
        worker.currentFile = event.filePath;
      } else if (event.type === 'test:start') {
        worker.currentTest = event.testName;
      } else if (event.type === 'test:end') {
        worker.currentTest = undefined;
      } else if (event.type === 'file:end') {
        worker.currentFile = undefined;
        worker.status = 'idle';
      }

      newWorkers.set(event.workerId!, worker);
      return newWorkers;
    });
  };

  useEffect(() => {
    connect();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { connected, events, stats, workers };
}
