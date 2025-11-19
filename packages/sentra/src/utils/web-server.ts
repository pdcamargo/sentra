import { spawn, ChildProcess } from 'child_process';
import net from 'net';

export interface WebServerConfig {
  command: string;
  port: number;
  timeout: number;
  reuseExistingServer: boolean;
}

export class WebServer {
  private process: ChildProcess | null = null;
  private wasExternallyRunning = false;

  constructor(private config: WebServerConfig) {}

  async start(): Promise<void> {
    // Check if server is already running
    const isRunning = await this.isPortInUse(this.config.port);

    if (isRunning) {
      if (this.config.reuseExistingServer) {
        console.log(`Web server already running on port ${this.config.port}, reusing it`);
        this.wasExternallyRunning = true;
        return;
      } else {
        throw new Error(
          `Port ${this.config.port} is already in use. ` +
          `Set webServer.reuseExistingServer to true to reuse the existing server.`
        );
      }
    }

    // Start the server
    console.log(`Starting web server: ${this.config.command}`);

    const [command, ...args] = this.config.command.split(' ');
    this.process = spawn(command, args, {
      stdio: 'pipe',
      shell: true,
      detached: false,
    });

    // Handle process errors
    this.process.on('error', (error) => {
      throw new Error(`Failed to start web server: ${error.message}`);
    });

    // Wait for the server to be ready
    await this.waitForServer();
    console.log(`Web server started and ready on port ${this.config.port}`);
  }

  async stop(): Promise<void> {
    // Don't stop if we're reusing an externally running server
    if (this.wasExternallyRunning) {
      console.log('Leaving web server running (was already running)');
      return;
    }

    if (this.process) {
      console.log('Stopping web server...');

      // Try graceful shutdown first
      this.process.kill('SIGTERM');

      // Wait a bit for graceful shutdown
      await this.sleep(1000);

      // Force kill if still running
      if (!this.process.killed) {
        this.process.kill('SIGKILL');
      }

      this.process = null;
      console.log('Web server stopped');
    }
  }

  private async isPortInUse(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const server = net.createServer();

      server.once('error', () => {
        resolve(true); // Port is in use
      });

      server.once('listening', () => {
        server.close();
        resolve(false); // Port is available
      });

      server.listen(port);
    });
  }

  private async waitForServer(): Promise<void> {
    const startTime = Date.now();

    while (Date.now() - startTime < this.config.timeout) {
      const isReady = await this.isPortInUse(this.config.port);

      if (isReady) {
        // Give it a bit more time to fully initialize
        await this.sleep(500);
        return;
      }

      await this.sleep(100);
    }

    throw new Error(
      `Web server did not start within ${this.config.timeout}ms. ` +
      `Command: ${this.config.command}`
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
