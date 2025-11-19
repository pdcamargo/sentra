/**
 * WebSocket server for streaming test events to UI clients
 */

import { WebSocketServer, WebSocket } from "ws";
import type { TestEventAggregator } from "../events/aggregator.js";
import type { TestEvent } from "../events/types.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { exec } from "node:child_process";
import { platform } from "node:os";

export interface UIServerOptions {
  port: number;
  open?: boolean; // Auto-open browser
}

export class UIServer {
  private wss?: WebSocketServer;
  private httpServer?: ReturnType<typeof createServer>;
  private clients = new Set<WebSocket>();
  private eventListener?: (event: TestEvent) => void;

  constructor(
    private aggregator: TestEventAggregator,
    private options: UIServerOptions,
  ) {}

  async start(): Promise<void> {
    // Create HTTP server for serving static UI files
    this.httpServer = createServer(async (req, res) => {
      // Try to serve static files from UI app dist
      try {
        await this.serveStaticFile(req.url || "/", res);
      } catch (error) {
        // Fallback to debug HTML if UI app not built
        if (req.url === "/" || req.url === "/index.html") {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.end(this.getDebugHTML());
        } else if (req.url === "/health") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ status: "ok", clients: this.clients.size }));
        } else {
          res.writeHead(404);
          res.end("Not found");
        }
      }
    });

    // Create WebSocket server attached to HTTP server
    this.wss = new WebSocketServer({ server: this.httpServer });

    this.wss.on("connection", (ws) => {
      console.log(`[UI Server] Client connected (total: ${this.clients.size + 1})`);
      this.clients.add(ws);

      // Send event history to new client
      const history = this.aggregator.getEvents();
      ws.send(
        JSON.stringify({
          type: "history",
          events: history,
        }),
      );

      ws.on("close", () => {
        this.clients.delete(ws);
        console.log(`[UI Server] Client disconnected (remaining: ${this.clients.size})`);
      });

      ws.on("message", (data) => {
        this.handleClientMessage(ws, data);
      });

      ws.on("error", (error) => {
        console.error("[UI Server] WebSocket error:", error);
      });
    });

    // Stream new events to all clients
    this.eventListener = (event: TestEvent) => {
      this.broadcast(event);
    };
    this.aggregator.on("event", this.eventListener);

    // Start HTTP server
    await new Promise<void>((resolve) => {
      this.httpServer!.listen(this.options.port, () => {
        console.log(
          `\n[UI Server] Started on http://localhost:${this.options.port}`,
        );
        console.log(
          `[UI Server] WebSocket endpoint: ws://localhost:${this.options.port}\n`,
        );
        resolve();
      });
    });

    // Auto-open browser if requested
    if (this.options.open) {
      await this.openBrowser();
    }
  }

  private async serveStaticFile(url: string, res: any): Promise<void> {
    // Get the directory where this file is located
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);

    // UI app dist is in ../../apps/ui-app/dist from packages/runner/src/ui
    const uiDistPath = resolve(__dirname, "../../../apps/ui-app/dist");

    // Default to index.html for root path
    let filePath = url === "/" ? join(uiDistPath, "index.html") : join(uiDistPath, url);

    // Check if file exists
    if (!existsSync(filePath)) {
      // Try appending .html
      if (!existsSync(filePath + ".html")) {
        // Try index.html in directory
        const indexPath = join(filePath, "index.html");
        if (existsSync(indexPath)) {
          filePath = indexPath;
        } else {
          throw new Error("File not found");
        }
      } else {
        filePath = filePath + ".html";
      }
    }

    // Read file
    const content = await readFile(filePath);

    // Determine content type
    const ext = filePath.split(".").pop();
    const contentTypes: Record<string, string> = {
      html: "text/html",
      js: "application/javascript",
      css: "text/css",
      json: "application/json",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      svg: "image/svg+xml",
    };

    const contentType = contentTypes[ext || "html"] || "application/octet-stream";

    res.writeHead(200, { "Content-Type": contentType });
    res.end(content);
  }

  private broadcast(event: TestEvent): void {
    const message = JSON.stringify(event);

    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    }
  }

  private handleClientMessage(ws: WebSocket, data: any): void {
    try {
      const message = JSON.parse(data.toString());

      switch (message.type) {
        case "ping":
          ws.send(JSON.stringify({ type: "pong" }));
          break;

        case "get:stats":
          const stats = this.aggregator.getStats();
          ws.send(
            JSON.stringify({
              type: "stats",
              data: stats,
            }),
          );
          break;

        case "get:events":
          const events = message.filter
            ? this.aggregator.getFilteredEvents(message.filter)
            : this.aggregator.getEvents();
          ws.send(
            JSON.stringify({
              type: "events",
              data: events,
            }),
          );
          break;

        default:
          console.log("[UI Server] Unknown message type:", message.type);
      }
    } catch (error) {
      console.error("[UI Server] Error handling client message:", error);
    }
  }

  private async openBrowser(): Promise<void> {
    const url = `http://localhost:${this.options.port}`;

    try {
      // Use native OS commands to open browser
      const os = platform();
      let command: string;

      switch (os) {
        case 'darwin': // macOS
          command = `open "${url}"`;
          break;
        case 'win32': // Windows
          command = `start "" "${url}"`;
          break;
        default: // Linux and others
          command = `xdg-open "${url}" || sensible-browser "${url}" || x-www-browser "${url}"`;
          break;
      }

      await new Promise<void>((resolve, reject) => {
        exec(command, (error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      console.log(`[UI Server] Browser opened at ${url}`);
    } catch (error) {
      console.warn(`[UI Server] Could not auto-open browser. Please open ${url} manually.`);
    }
  }

  private getDebugHTML(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sentra Test UI - Debug View</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #1e1e1e;
      color: #d4d4d4;
      padding: 20px;
    }
    .container { max-width: 1400px; margin: 0 auto; }
    h1 {
      color: #4ec9b0;
      margin-bottom: 20px;
      font-size: 24px;
    }
    .status {
      background: #2d2d2d;
      padding: 15px;
      border-radius: 8px;
      margin-bottom: 20px;
    }
    .status-item {
      display: inline-block;
      margin-right: 20px;
      padding: 5px 10px;
      background: #3e3e3e;
      border-radius: 4px;
    }
    .events {
      background: #252526;
      border-radius: 8px;
      padding: 20px;
      max-height: 70vh;
      overflow-y: auto;
    }
    .event {
      padding: 12px;
      margin-bottom: 10px;
      border-left: 3px solid #4ec9b0;
      background: #2d2d2d;
      border-radius: 4px;
      font-size: 13px;
      line-height: 1.5;
    }
    .event-type {
      color: #4ec9b0;
      font-weight: bold;
      margin-right: 10px;
    }
    .event-time {
      color: #858585;
      font-size: 11px;
    }
    .event-data {
      margin-top: 8px;
      padding: 8px;
      background: #1e1e1e;
      border-radius: 4px;
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: 12px;
      overflow-x: auto;
    }
    .connected { color: #4ec9b0; }
    .disconnected { color: #f48771; }
    pre { margin: 0; white-space: pre-wrap; word-wrap: break-word; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🚀 Sentra Test UI - Debug View</h1>

    <div class="status">
      <div class="status-item">
        Status: <span id="status" class="disconnected">Disconnected</span>
      </div>
      <div class="status-item">
        Events: <span id="event-count">0</span>
      </div>
      <div class="status-item">
        Active Tests: <span id="active-tests">0</span>
      </div>
    </div>

    <div class="events" id="events">
      <p style="color: #858585;">Connecting to test runner...</p>
    </div>
  </div>

  <script>
    const eventsContainer = document.getElementById('events');
    const statusEl = document.getElementById('status');
    const eventCountEl = document.getElementById('event-count');
    const activeTestsEl = document.getElementById('active-tests');
    let eventCount = 0;
    let activeTests = new Set();

    // Connect to WebSocket
    const ws = new WebSocket('ws://' + window.location.host);

    ws.onopen = () => {
      statusEl.textContent = 'Connected';
      statusEl.className = 'connected';
      eventsContainer.innerHTML = '<p style="color: #858585;">Waiting for test events...</p>';
    };

    ws.onclose = () => {
      statusEl.textContent = 'Disconnected';
      statusEl.className = 'disconnected';
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'history') {
          // Clear and show history
          eventsContainer.innerHTML = '';
          data.events.forEach(evt => addEvent(evt));
        } else {
          // New event
          addEvent(data);
        }
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };

    function addEvent(event) {
      // Update active tests tracking
      if (event.type === 'test:start') {
        activeTests.add(event.testId);
      } else if (event.type === 'test:end') {
        activeTests.delete(event.testId);
      }

      activeTestsEl.textContent = activeTests.size;

      const eventEl = document.createElement('div');
      eventEl.className = 'event';

      const time = new Date(event.timestamp).toLocaleTimeString();
      const eventType = event.type;

      let summary = '';
      switch (eventType) {
        case 'test:start':
          summary = \`Test started: \${event.testName}\`;
          break;
        case 'test:end':
          summary = \`Test \${event.result.status}: \${event.result.name} (\${event.result.duration}ms)\`;
          break;
        case 'command:start':
          summary = \`Command: \${event.command}(\${event.args?.join(', ') || ''})\`;
          break;
        case 'assertion:start':
          summary = \`Assertion: \${event.matcher} on \${event.target}\`;
          break;
        default:
          summary = eventType;
      }

      eventEl.innerHTML = \`
        <div>
          <span class="event-type">\${eventType}</span>
          <span class="event-time">\${time}</span>
        </div>
        <div>\${summary}</div>
        <div class="event-data">
          <pre>\${JSON.stringify(event, null, 2)}</pre>
        </div>
      \`;

      if (eventsContainer.querySelector('p')) {
        eventsContainer.innerHTML = '';
      }

      eventsContainer.insertBefore(eventEl, eventsContainer.firstChild);

      eventCount++;
      eventCountEl.textContent = eventCount;

      // Keep only last 50 events in DOM for performance
      while (eventsContainer.children.length > 50) {
        eventsContainer.removeChild(eventsContainer.lastChild);
      }
    }
  </script>
</body>
</html>`;
  }

  async stop(): Promise<void> {
    // Remove event listener
    if (this.eventListener) {
      this.aggregator.removeListener("event", this.eventListener);
    }

    // Close all WebSocket connections
    for (const client of this.clients) {
      client.close();
    }
    this.clients.clear();

    // Close WebSocket server
    if (this.wss) {
      await new Promise<void>((resolve) => {
        this.wss!.close(() => {
          console.log("[UI Server] WebSocket server closed");
          resolve();
        });
      });
    }

    // Close HTTP server
    if (this.httpServer) {
      await new Promise<void>((resolve) => {
        this.httpServer!.close(() => {
          console.log("[UI Server] HTTP server closed");
          resolve();
        });
      });
    }
  }
}
