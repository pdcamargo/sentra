import { useState } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { TestTree } from './components/TestTree';
import { CommandLog } from './components/CommandLog';
import { WorkerPanel } from './components/WorkerPanel';
import { TestStats } from './components/TestStats';
import './styles/App.css';

// WebSocket URL - defaults to same host on port 9223
const WS_URL = `ws://${window.location.hostname}:9223`;

function App() {
  const { connected, events, stats, workers } = useWebSocket(WS_URL);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);

  return (
    <div className="app">
      <header className="header">
        <h1>Sentra Test UI</h1>
        <div className="connection-status">
          <div className={`status-dot ${connected ? 'connected' : 'disconnected'}`} />
          <span>{connected ? 'Connected' : 'Disconnected'}</span>
        </div>
      </header>

      <div className="main-content">
        <aside className="sidebar">
          <div className="sidebar-header">Test Files</div>
          <div className="test-tree">
            <TestTree
              events={events}
              selectedTestId={selectedTestId}
              onTestSelect={setSelectedTestId}
            />
          </div>
        </aside>

        <main className="content-area">
          <TestStats stats={stats} />
          <div className="command-log">
            <CommandLog
              events={events}
              selectedTestId={selectedTestId}
            />
          </div>
          <WorkerPanel workers={workers} />
        </main>
      </div>
    </div>
  );
}

export default App;
