import './WorkerPanel.css';

interface WorkerPanelProps {
  workers: Map<string, {
    id: string;
    status: 'idle' | 'running';
    currentFile?: string;
    currentTest?: string;
  }>;
}

export function WorkerPanel({ workers }: WorkerPanelProps) {
  const workerArray = Array.from(workers.values());

  if (workerArray.length === 0) {
    return null;
  }

  const getFileName = (path?: string) => {
    if (!path) return '';
    const parts = path.split('/');
    return parts[parts.length - 1];
  };

  return (
    <div className="worker-panel-container">
      <div className="worker-panel-header">
        Workers ({workerArray.length})
      </div>
      <div className="worker-list">
        {workerArray.map((worker) => (
          <div key={worker.id} className="worker-item">
            <span className="worker-id">{worker.id}</span>
            <span className={`worker-status status-${worker.status}`}>
              {worker.status === 'running' ? '🔄' : '⏸'}
            </span>
            {worker.currentFile && (
              <span className="worker-current">
                {getFileName(worker.currentFile)}
                {worker.currentTest && ` › ${worker.currentTest}`}
              </span>
            )}
            {!worker.currentFile && (
              <span className="worker-idle">Idle</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
