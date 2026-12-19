import { useCallback, useEffect, useState } from 'react';
import RiskBadge from './RiskBadge.jsx';
import { fetchRecommendations } from '../services/recommendationService.js';

const EMPTY_SUMMARY = {
  totalProductsRequiringReorder: 0,
  highRiskCount: 0,
  mediumRiskCount: 0,
  lowRiskCount: 0,
  totalRecommendedUnits: 0,
  totalEstimatedReorderValue: 0,
  missingSupplierCount: 0,
};

const DEFAULT_PAGINATION = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

const SORT_OPTIONS = [
  { value: 'riskLevel:desc', label: 'Sort: Highest Risk First' },
  { value: 'recommendedReorderQuantity:desc', label: 'Sort: Reorder Qty (High → Low)' },
  { value: 'recommendedReorderQuantity:asc', label: 'Sort: Reorder Qty (Low → High)' },
  { value: 'daysOfCoverage:asc', label: 'Sort: Coverage (Lowest First)' },
  { value: 'daysOfCoverage:desc', label: 'Sort: Coverage (Highest First)' },
];

export default function ReorderRecommendationsSection({
  refreshToken = 0,
  onCreatePurchaseOrder,
  onViewDetails,
}) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [riskLevel, setRiskLevel] = useState('');
  const [sortChoice, setSortChoice] = useState('riskLevel:desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError('');
    const [sortBy, sortOrder] = sortChoice.split(':');
    try {
      const response = await fetchRecommendations({
        page,
        limit,
        search: debouncedSearch,
        riskLevel,
        sortBy,
        sortOrder,
      });
      setItems(response.data || []);
      setSummary(response.summary || EMPTY_SUMMARY);
      setPagination(response.pagination || DEFAULT_PAGINATION);
    } catch (err) {
      setItems([]);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load reorder recommendations.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, riskLevel, sortChoice]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations, refreshToken]);

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setRiskLevel('');
    setSortChoice('riskLevel:desc');
    setPage(1);
  };

  const hasActiveFilters = Boolean(debouncedSearch || riskLevel);
  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <section className="space-y-5 border-t border-slate-800 pt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Reorder Recommendations
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Products requiring replenishment based on live coverage, minimum stock, and
            supplier lead time. Zero-quantity orders are excluded automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRecommendations}
          disabled={loading}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-60"
        >
          {loading ? 'Refreshing...' : 'Refresh Recommendations'}
        </button>
      </div>

      {/* 5 Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Requiring Replenishment
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {summary.totalProductsRequiringReorder}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-rose-300/80">
            High-Risk
          </p>
          <p className="mt-2 text-2xl font-semibold text-rose-300">
            {summary.highRiskCount}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-amber-300/80">
            Medium-Risk
          </p>
          <p className="mt-2 text-2xl font-semibold text-amber-300">
            {summary.mediumRiskCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-300/80">
            Low-Risk
          </p>
          <p className="mt-2 text-2xl font-semibold text-emerald-300">
            {summary.lowRiskCount}
          </p>
        </div>
        <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-300/80">
            Total Reorder Units
          </p>
          <p className="mt-2 text-2xl font-semibold text-indigo-300">
            {summary.totalRecommendedUnits}
          </p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="min-w-[200px] flex-1">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search recommendations by product or SKU..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <select
          value={riskLevel}
          onChange={(e) => {
            setRiskLevel(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="">All Risk Levels</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>

        <select
          value={sortChoice}
          onChange={(e) => {
            setSortChoice(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Clear
          </button>
        ) : null}
      </div>

      {/* Recommendations Table */}
      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
          Calculating reorder recommendations...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
          <h3 className="text-base font-semibold text-white">
            {hasActiveFilters
              ? 'No matching recommendations'
              : 'All products are adequately stocked'}
          </h3>
          <p className="mt-2 text-sm text-slate-400">
            {hasActiveFilters
              ? 'Adjust your search query or risk level filter.'
              : 'No products currently require replenishment based on lead-time demand and minimum stock.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
              <thead className="bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th scope="col" className="px-4 py-3.5">Product</th>
                  <th scope="col" className="px-3 py-3.5">SKU</th>
                  <th scope="col" className="px-3 py-3.5 text-right">Current</th>
                  <th scope="col" className="px-3 py-3.5 text-right">Min</th>
                  <th scope="col" className="px-3 py-3.5 text-right">Daily Demand</th>
                  <th scope="col" className="px-3 py-3.5 text-right">Days Coverage</th>
                  <th scope="col" className="px-3 py-3.5">Supplier</th>
                  <th scope="col" className="px-3 py-3.5 text-right">Lead Time</th>
                  <th scope="col" className="px-3 py-3.5">Risk Level</th>
                  <th scope="col" className="px-3 py-3.5 text-right">Reorder Qty</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {items.map((item) => (
                  <tr key={item.productId} className="transition hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onViewDetails?.(item.productId)}
                        className="text-left font-medium text-white hover:text-indigo-300"
                        title={item.explanation}
                      >
                        {item.productName}
                      </button>
                      {item.warnings?.length > 0 ? (
                        <div className="mt-0.5 text-[11px] text-amber-300/90">
                          {item.missingSupplier
                            ? 'Assign supplier before ordering'
                            : item.missingLeadTime
                              ? 'Lead time missing'
                              : 'Zero daily demand'}
                        </div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-xs text-slate-300">
                        {item.sku}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right font-medium text-white">
                      {item.currentStock}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-slate-300">
                      {item.minimumStock}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-slate-300">
                      {item.averageDailyDemand}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-slate-200">
                      {item.daysOfCoverage !== null ? `${item.daysOfCoverage}d` : 'N/A'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-xs">
                      {item.supplier ? (
                        <span className="text-slate-200">{item.supplier.supplierName}</span>
                      ) : (
                        <span className="text-amber-300">Missing</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right text-slate-300">
                      {item.supplier?.averageLeadTimeDays !== null &&
                      item.supplier?.averageLeadTimeDays !== undefined
                        ? `${item.supplier.averageLeadTimeDays}d`
                        : '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <RiskBadge level={item.riskLevel} />
                    </td>
                    <td
                      className="whitespace-nowrap px-3 py-3.5 text-right font-semibold text-indigo-300"
                      title={item.explanation}
                    >
                      {item.recommendedReorderQuantity} units
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      {item.canCreatePurchaseOrder ? (
                        <button
                          type="button"
                          onClick={() => onCreatePurchaseOrder?.(item)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
                        >
                          Create Purchase Order
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title={item.blockedReason || 'Cannot create purchase order'}
                          className="cursor-not-allowed rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-400 opacity-75"
                        >
                          Supplier Required
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagination.total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3 text-sm text-slate-400">
          <div>
            Showing <span className="font-medium text-white">{startItem}</span>–
            <span className="font-medium text-white">{endItem}</span> of{' '}
            <span className="font-medium text-white">{pagination.total}</span>{' '}
            recommendations
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 outline-none focus:border-indigo-500"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!pagination.hasPrevPage || loading}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-xs text-slate-300">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.hasNextPage || loading}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
