/**
 * Event aggregator for collecting and indexing test execution events
 */

import { EventEmitter } from "node:events";
import type { TestEvent, EventFilter } from "./types.js";

export class TestEventAggregator extends EventEmitter {
  private events: TestEvent[] = [];
  private eventsByTest = new Map<string, TestEvent[]>();
  private eventsByFile = new Map<string, TestEvent[]>();
  private eventsByWorker = new Map<string, TestEvent[]>();
  private eventsByType = new Map<string, TestEvent[]>();
  private activeTests = new Set<string>();
  private activeFiles = new Set<string>();

  /**
   * Emit a test event
   */
  emitEvent(event: TestEvent): void {
    // Store in main event list
    this.events.push(event);

    // Index by test
    if ("testId" in event && event.testId) {
      const testEvents = this.eventsByTest.get(event.testId) || [];
      testEvents.push(event);
      this.eventsByTest.set(event.testId, testEvents);
    }

    // Index by file
    if ("fileId" in event && event.fileId) {
      const fileEvents = this.eventsByFile.get(event.fileId) || [];
      fileEvents.push(event);
      this.eventsByFile.set(event.fileId, fileEvents);
    }

    // Index by worker
    if (event.workerId) {
      const workerEvents = this.eventsByWorker.get(event.workerId) || [];
      workerEvents.push(event);
      this.eventsByWorker.set(event.workerId, workerEvents);
    }

    // Index by type
    const typeEvents = this.eventsByType.get(event.type) || [];
    typeEvents.push(event);
    this.eventsByType.set(event.type, typeEvents);

    // Track active tests
    if (event.type === "test:start") {
      this.activeTests.add(event.testId);
    } else if (event.type === "test:end") {
      this.activeTests.delete(event.testId);
    }

    // Track active files
    if (event.type === "file:start") {
      this.activeFiles.add(event.fileId);
    } else if (event.type === "file:end") {
      this.activeFiles.delete(event.fileId);
    }

    // Emit to listeners
    this.emit("event", event);
  }

  /**
   * Get all events
   */
  getEvents(): TestEvent[] {
    return [...this.events];
  }

  /**
   * Get events for a specific test
   */
  getEventsForTest(testId: string): TestEvent[] {
    return this.eventsByTest.get(testId) || [];
  }

  /**
   * Get events for a specific file
   */
  getEventsForFile(fileId: string): TestEvent[] {
    return this.eventsByFile.get(fileId) || [];
  }

  /**
   * Get events for a specific worker
   */
  getEventsForWorker(workerId: string): TestEvent[] {
    return this.eventsByWorker.get(workerId) || [];
  }

  /**
   * Get events of a specific type
   */
  getEventsByType<T extends TestEvent["type"]>(
    type: T,
  ): Extract<TestEvent, { type: T }>[] {
    return (this.eventsByType.get(type) || []) as Extract<
      TestEvent,
      { type: T }
    >[];
  }

  /**
   * Get currently active tests
   */
  getActiveTests(): string[] {
    return Array.from(this.activeTests);
  }

  /**
   * Get currently active files
   */
  getActiveFiles(): string[] {
    return Array.from(this.activeFiles);
  }

  /**
   * Get filtered events
   */
  getFilteredEvents(filter: EventFilter): TestEvent[] {
    let filtered = [...this.events];

    if (filter.types && filter.types.length > 0) {
      filtered = filtered.filter((event) => filter.types!.includes(event.type));
    }

    if (filter.testId) {
      filtered = filtered.filter(
        (event) => "testId" in event && event.testId === filter.testId,
      );
    }

    if (filter.fileId) {
      filtered = filtered.filter(
        (event) => "fileId" in event && event.fileId === filter.fileId,
      );
    }

    if (filter.workerId) {
      filtered = filtered.filter((event) => event.workerId === filter.workerId);
    }

    if (filter.timeRange) {
      filtered = filtered.filter(
        (event) =>
          event.timestamp >= filter.timeRange!.start &&
          event.timestamp <= filter.timeRange!.end,
      );
    }

    return filtered;
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalEvents: number;
    totalTests: number;
    activeTests: number;
    activeFiles: number;
    eventsByType: Record<string, number>;
  } {
    const eventsByType: Record<string, number> = {};
    for (const [type, events] of this.eventsByType.entries()) {
      eventsByType[type] = events.length;
    }

    return {
      totalEvents: this.events.length,
      totalTests: this.eventsByTest.size,
      activeTests: this.activeTests.size,
      activeFiles: this.activeFiles.size,
      eventsByType,
    };
  }

  /**
   * Clear all events and state
   */
  clear(): void {
    this.events = [];
    this.eventsByTest.clear();
    this.eventsByFile.clear();
    this.eventsByWorker.clear();
    this.eventsByType.clear();
    this.activeTests.clear();
    this.activeFiles.clear();
    this.removeAllListeners();
  }
}
