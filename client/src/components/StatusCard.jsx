const formatDbLabel = (status) => {
  const labels = {
    connected: 'Connected',
    connecting: 'Connecting',
    disconnected: 'Disconnected',
    disconnecting: 'Disconnecting',
    not_configured: 'Not Configured',
  };
  return labels[status] || status || 'Unknown';
};

export default function StatusCard({ loading, error, health, onRetry }) {
  const isHealthy = health?.status === 'ok';
  const dbStatus = health?.database?.status;

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-white">System Health Check</h2>
          <p className="text-sm text-slate-400">
            Live response from the Express backend API
          </p>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Checking...' : 'Refresh Status'}
        </button>
      </div>

      {loading && !health ? (
        <p className="mt-5 text-sm text-slate-400">Contacting API server...</p>
      ) : error ? (
        <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <p className="font-medium">Unable to reach backend API</p>
          <p className="mt-1 text-rose-300">{error}</p>
        </div>
      ) : health ? (
        <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              API Status
            </dt>
            <dd className="mt-2 flex items-center gap-2 text-base font-semibold text-white">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isHealthy ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              {isHealthy ? 'Online' : 'Offline'}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Database
            </dt>
            <dd className="mt-2 flex items-center gap-2 text-base font-semibold text-white">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  dbStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {formatDbLabel(dbStatus)}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Environment
            </dt>
            <dd className="mt-2 text-base font-semibold capitalize text-white">
              {health.environment}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Uptime
            </dt>
            <dd className="mt-2 text-base font-semibold text-white">
              {health.uptimeSeconds}s
            </dd>
          </div>
        </dl>
      ) : null}

      {health?.timestamp ? (
        <p className="mt-4 text-xs text-slate-500">
          Last checked: {new Date(health.timestamp).toLocaleString()}
        </p>
      ) : null}
    </section>
  );
}
