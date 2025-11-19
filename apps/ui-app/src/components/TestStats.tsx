import './TestStats.css';

interface TestStatsProps {
  stats: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    skippedTests: number;
    totalFiles: number;
    duration: number;
  };
}

export function TestStats({ stats }: TestStatsProps) {
  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const passRate = stats.totalTests > 0
    ? ((stats.passedTests / stats.totalTests) * 100).toFixed(1)
    : '0';

  return (
    <div className="stats-panel-container">
      <div className="stat-item">
        <div className="stat-label">Total Tests</div>
        <div className="stat-value">{stats.totalTests}</div>
      </div>

      <div className="stat-item">
        <div className="stat-label">Passed</div>
        <div className="stat-value passed">{stats.passedTests}</div>
      </div>

      <div className="stat-item">
        <div className="stat-label">Failed</div>
        <div className="stat-value failed">{stats.failedTests}</div>
      </div>

      <div className="stat-item">
        <div className="stat-label">Skipped</div>
        <div className="stat-value skipped">{stats.skippedTests}</div>
      </div>

      <div className="stat-item">
        <div className="stat-label">Pass Rate</div>
        <div className="stat-value">{passRate}%</div>
      </div>

      <div className="stat-item">
        <div className="stat-label">Files</div>
        <div className="stat-value">{stats.totalFiles}</div>
      </div>

      <div className="stat-item">
        <div className="stat-label">Duration</div>
        <div className="stat-value">{formatDuration(stats.duration)}</div>
      </div>
    </div>
  );
}
