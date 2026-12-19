import { useCallback, useEffect, useState } from 'react';
import RiskTable from '../components/RiskTable.jsx';
import RiskDetailModal from '../components/RiskDetailModal.jsx';
import ReorderRecommendationsSection from '../components/ReorderRecommendationsSection.jsx';
import PurchaseOrderModal from '../components/PurchaseOrderModal.jsx';
import { fetchRisks, fetchRiskSummary } from '../services/riskService.js';

const EMPTY_SUMMARY = {
  totalProductsAnalysed: 0,
  highRiskCount: 0,
  mediumRiskCount: 0,
  lowRiskCount: 0,
  productsRequiringReorder: 0,
  missingSupplierCount: 0,
  averageSupplierReliabilityScore: null,
};

const RISK_FILTER_OPTIONS = [
  { value: '', label: 'All Levels' },
  { value: 'HIGH', label: 'HIGH' },
  { value: 'MEDIUM', label: 'MEDIUM' },
  { value: 'LOW', label: 'LOW' },
];

export default function RiskIntelligencePage({ onNavigate }) {
  const [risks, setRisks] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);

  const [riskLevelFilter, setRiskLevelFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [poSuccessMessage, setPoSuccessMessage] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [poPrefill, setPoPrefill] = useState(null);
  const [recRefreshToken, setRecRefreshToken] = useState(0);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const loadRiskData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, summaryRes] = await Promise.all([
        fetchRisks({ riskLevel: riskLevelFilter, search: debouncedSearch }),
        fetchRiskSummary(),
      ]);
      setRisks(listRes.data || []);
      setSummary(summaryRes.data || EMPTY_SUMMARY);
    } catch (err) {
      setRisks([]);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load risk intelligence data.'
      );
    } finally {
      setLoading(false);
    }
  }, [riskLevelFilter, debouncedSearch]);

  useEffect(() => {
    loadRiskData();
  }, [loadRiskData]);

  const handleClearFilters = () => {
    setRiskLevelFilter('');
    setSearchInput('');
    setDebouncedSearch('');
  };

  const handleRefreshAll = async () => {
    await loadRiskData();
    setRecRefreshToken((prev) => prev + 1);
  };

  const handlePurchaseOrderCreated = (order) => {
    setPoPrefill(null);
    setPoSuccessMessage(
      `Purchase order ${order.orderNumber} created for ${order.quantity} unit(s) of ${
        order.product?.productName || 'product'
      }. Inventory will update only upon delivery.`
    );
    setRecRefreshToken((prev) => prev + 1);
  };

  const hasActiveFilters = Boolean(riskLevelFilter || debouncedSearch);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Supply Chain Risk Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Deterministic stockout coverage, supplier reliability risk, and reorder
            quantity recommendations computed live from MongoDB Atlas data.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={loading}
          className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Refreshing...' : 'Refresh Analysis'}
        </button>
      </section>

      {/* Primary KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Total Products Analysed
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {summary.totalProductsAnalysed}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-rose-300/80">
            High-Risk Products
          </p>
          <p className="mt-2 text-2xl font-semibold text-rose-300">
            {summary.highRiskCount}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-amber-300/80">
            Medium-Risk Products
          </p>
          <p className="mt-2 text-2xl font-semibold text-amber-300">
            {summary.mediumRiskCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-300/80">
            Low-Risk Products
          </p>
          <p className="mt-2 text-2xl font-semibold text-emerald-300">
            {summary.lowRiskCount}
          </p>
        </div>
      </section>

      {/* Secondary Live Metrics */}
      <section className="flex flex-wrap items-center gap-6 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-3.5 text-sm text-slate-300">
        <div>
          Products Requiring Reorder:{' '}
          <span className="font-semibold text-indigo-300">
            {summary.productsRequiringReorder}
          </span>
        </div>
        <div>
          Avg Supplier Reliability:{' '}
          <span className="font-semibold text-white">
            {summary.averageSupplierReliabilityScore !== null
              ? `${summary.averageSupplierReliabilityScore}/100`
              : '—'}
          </span>
        </div>
        {summary.missingSupplierCount > 0 ? (
          <div className="text-amber-300">
            Missing Supplier Data:{' '}
            <span className="font-semibold">{summary.missingSupplierCount}</span>
          </div>
        ) : null}
      </section>

      {error ? (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-rose-300 hover:text-white"
            aria-label="Dismiss error message"
          >
            ✕
          </button>
        </div>
      ) : null}

      {/* Search & Risk Filter Toolbar */}
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="risk-search" className="sr-only">
            Search by product name or SKU
          </label>
          <input
            id="risk-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by risk level">
          {RISK_FILTER_OPTIONS.map((option) => {
            const active = riskLevelFilter === option.value;
            return (
              <button
                key={option.label}
                type="button"
                onClick={() => setRiskLevelFilter(option.value)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Clear
          </button>
        ) : null}
      </section>

      {poSuccessMessage ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <span>{poSuccessMessage}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate?.('purchase-orders')}
              className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
            >
              View Purchase Orders →
            </button>
            <button
              type="button"
              onClick={() => setPoSuccessMessage('')}
              className="text-emerald-300 hover:text-white"
              aria-label="Dismiss purchase order success message"
            >
              ✕
            </button>
          </div>
        </div>
      ) : null}

      <RiskTable
        items={risks}
        loading={loading}
        hasActiveFilters={hasActiveFilters}
        onViewDetails={(id) => setSelectedProductId(id)}
        onClearFilters={handleClearFilters}
      />

      <ReorderRecommendationsSection
        refreshToken={recRefreshToken}
        onCreatePurchaseOrder={(rec) => setPoPrefill(rec)}
        onViewDetails={(id) => setSelectedProductId(id)}
      />

      <RiskDetailModal
        productId={selectedProductId}
        onClose={() => setSelectedProductId(null)}
      />

      <PurchaseOrderModal
        isOpen={Boolean(poPrefill)}
        prefill={poPrefill}
        onClose={() => setPoPrefill(null)}
        onCreated={handlePurchaseOrderCreated}
      />
    </main>
  );
}
