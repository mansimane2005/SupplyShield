import { useCallback, useEffect, useState } from 'react';
import StatusCard from '../components/StatusCard.jsx';
import { fetchHealthStatus } from '../services/healthService.js';

const PLATFORM_MODULES = [
  { name: 'Inventory Monitoring', status: 'Active', page: 'inventory' },
  { name: 'Supplier Reliability Scoring', status: 'Active', page: 'suppliers' },
  { name: 'Stockout Risk Analysis', status: 'Active', page: 'risks' },
  { name: 'Reorder Recommendations', status: 'Active', page: 'risks' },
];

export default function HomePage({ onNavigate }) {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Request failed. Verify that the Express server is running.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-12">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            SupplyShield
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-400">
            Supply Chain Risk Intelligence &amp; Inventory Monitoring Platform.
            Manage SKUs, stock thresholds, and pricing with live MongoDB Atlas
            persistence.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate?.('inventory')}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
        >
          Open Inventory Management →
        </button>
      </section>

      <StatusCard
        loading={loading}
        error={error}
        health={health}
        onRetry={checkHealth}
      />

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Platform Modules
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_MODULES.map((mod) => {
            const isActive = Boolean(mod.page);
            return isActive ? (
              <button
                key={mod.name}
                type="button"
                onClick={() => onNavigate?.(mod.page)}
                className="flex flex-col items-start gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-3.5 text-left transition hover:border-indigo-400 hover:bg-indigo-500/20"
              >
                <span className="text-sm font-semibold text-white">{mod.name}</span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                  {mod.status}
                </span>
              </button>
            ) : (
              <div
                key={mod.name}
                className="flex flex-col items-start gap-2 rounded-xl border border-slate-800/80 bg-slate-900/50 px-4 py-3.5"
              >
                <span className="text-sm font-medium text-slate-300">{mod.name}</span>
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-400">
                  {mod.status}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
