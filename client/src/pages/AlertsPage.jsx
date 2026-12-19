import { useCallback, useEffect, useState } from 'react';
import RiskBadge from '../components/RiskBadge.jsx';
import AlertDetailModal from '../components/AlertDetailModal.jsx';
import {
  fetchAlerts,
  fetchAlertSummary,
  evaluateAlerts,
  markAlertAsRead,
  dismissAlert,
  markAllAlertsAsRead,
} from '../services/alertService.js';

const EMPTY_SUMMARY = {
  totalActiveAlerts: 0,
  highSeverityCount: 0,
  mediumSeverityCount: 0,
  lowSeverityCount: 0,
  unreadCount: 0,
  resolvedCount: 0,
  dismissedCount: 0,
};

const DEFAULT_PAGINATION = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

const ALERT_TYPE_LABELS = {
  LOW_STOCK: 'Low Stock',
  HIGH_STOCKOUT_RISK: 'High Stockout Risk',
  SUPPLIER_RISK: 'Supplier Risk',
  PURCHASE_ORDER_DELAY: 'PO Delay',
  REORDER_REQUIRED: 'Reorder Required',
};

const renderRelatedEntity = (alert) => {
  if (alert.relatedPurchaseOrder) {
    return (
      <span className="font-mono text-xs text-slate-300">
        {alert.relatedPurchaseOrder.orderNumber}
      </span>
    );
  }
  if (alert.relatedProduct) {
    return (
      <div className="text-xs">
        <div className="text-slate-200">{alert.relatedProduct.productName}</div>
        <div className="font-mono text-[11px] text-slate-500">
          {alert.relatedProduct.sku}
        </div>
      </div>
    );
  }
  if (alert.relatedSupplier) {
    return (
      <div className="text-xs">
        <div className="text-slate-200">{alert.relatedSupplier.supplierName}</div>
        <div className="font-mono text-[11px] text-slate-500">
          {alert.relatedSupplier.supplierCode}
        </div>
      </div>
    );
  }
  return <span className="text-xs text-slate-500">—</span>;
};

export default function AlertsPage({ onNavigate, onUnreadCountChange }) {
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedAlert, setSelectedAlert] = useState(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = setTimeout(() => setSuccessMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, summaryRes] = await Promise.all([
        fetchAlerts({
          page,
          limit: 10,
          severity: severityFilter,
          alertType: typeFilter,
          isRead: readFilter,
          search: debouncedSearch,
        }),
        fetchAlertSummary(),
      ]);
      setAlerts(listRes.data || []);
      setPagination(listRes.pagination || DEFAULT_PAGINATION);
      const nextSummary = summaryRes.data || EMPTY_SUMMARY;
      setSummary(nextSummary);
      onUnreadCountChange?.(nextSummary.unreadCount ?? 0);
    } catch (err) {
      setAlerts([]);
      setError(
        err.response?.data?.message || err.message || 'Failed to load alerts.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, severityFilter, typeFilter, readFilter, debouncedSearch, onUnreadCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEvaluate = async () => {
    setEvaluating(true);
    setError('');
    try {
      const res = await evaluateAlerts();
      const d = res.data;
      setSuccessMessage(
        `Evaluated alerts: ${d.createdCount} new, ${d.updatedCount} updated, ${d.reactivatedCount} reactivated, ${d.resolvedCount} resolved.`
      );
      setPage(1);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to evaluate alerts.'
      );
    } finally {
      setEvaluating(false);
    }
  };

  const handleMarkRead = async (id) => {
    setActionBusy(true);
    setError('');
    try {
      const res = await markAlertAsRead(id);
      if (selectedAlert?._id === id) {
        setSelectedAlert(res.data);
      }
      setSuccessMessage('Alert marked as read.');
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to mark alert as read.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleDismiss = async (id) => {
    setActionBusy(true);
    setError('');
    try {
      await dismissAlert(id);
      if (selectedAlert?._id === id) {
        setSelectedAlert(null);
      }
      setSuccessMessage('Alert dismissed.');
      if (alerts.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await loadData();
      }
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to dismiss alert.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkAllRead = async () => {
    setActionBusy(true);
    setError('');
    try {
      const res = await markAllAlertsAsRead();
      setSuccessMessage(`Marked ${res.data.modifiedCount} alert(s) as read.`);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to mark all alerts as read.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSeverityFilter('');
    setTypeFilter('');
    setReadFilter('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    debouncedSearch || severityFilter || typeFilter || readFilter !== ''
  );

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Alerts &amp; Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Actionable alerts derived from live inventory levels, risk analysis, supplier
            reliability, reorder needs, and delayed purchase orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={actionBusy || summary.unreadCount === 0}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mark All as Read
          </button>
          <button
            type="button"
            onClick={handleEvaluate}
            disabled={evaluating}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {evaluating ? 'Evaluating...' : 'Evaluate Alerts'}
          </button>
        </div>
      </section>

      {/* 5 Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Total Active
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {summary.totalActiveAlerts}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-rose-300/80">
            High Severity
          </p>
          <p className="mt-2 text-2xl font-semibold text-rose-300">
            {summary.highSeverityCount}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-amber-300/80">
            Medium Severity
          </p>
          <p className="mt-2 text-2xl font-semibold text-amber-300">
            {summary.mediumSeverityCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-300/80">
            Low Severity
          </p>
          <p className="mt-2 text-2xl font-semibold text-emerald-300">
            {summary.lowSeverityCount}
          </p>
        </div>
        <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-300/80">
            Unread Alerts
          </p>
          <p className="mt-2 text-2xl font-semibold text-indigo-300">
            {summary.unreadCount}
          </p>
        </div>
      </section>

      {successMessage ? (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            className="text-emerald-300 hover:text-white"
            aria-label="Dismiss success message"
          >
            ✕
          </button>
        </div>
      ) : null}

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

      {/* Toolbar */}
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="min-w-[200px] flex-1">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search alerts by title or details..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <select
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="">All Severities</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="">All Alert Types</option>
          <option value="LOW_STOCK">Low Stock</option>
          <option value="HIGH_STOCKOUT_RISK">High Stockout Risk</option>
          <option value="SUPPLIER_RISK">Supplier Risk</option>
          <option value="PURCHASE_ORDER_DELAY">PO Delay</option>
          <option value="REORDER_REQUIRED">Reorder Required</option>
        </select>

        <select
          value={readFilter}
          onChange={(e) => {
            setReadFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="">All Read States</option>
          <option value="false">Unread</option>
          <option value="true">Read</option>
        </select>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            Clear
          </button>
        ) : null}
      </section>

      {/* Alerts Table */}
      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
          Loading alerts...
        </div>
      ) : alerts.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
          <h3 className="text-base font-semibold text-white">
            {hasActiveFilters ? 'No matching alerts' : 'No active alerts'}
          </h3>
          <p className="mt-2 text-sm text-slate-400">
            {hasActiveFilters
              ? 'Try changing your search query or filters.'
              : 'Click "Evaluate Alerts" to scan current inventory, suppliers, and purchase orders.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
              <thead className="bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Alert</th>
                  <th className="px-3 py-3.5">Type</th>
                  <th className="px-3 py-3.5">Related</th>
                  <th className="px-3 py-3.5">Severity</th>
                  <th className="px-3 py-3.5">Created</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {alerts.map((alert) => (
                  <tr
                    key={alert._id}
                    className={`transition hover:bg-slate-800/40 ${
                      !alert.isRead ? 'bg-indigo-500/5' : ''
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => setSelectedAlert(alert)}
                        className={`text-left hover:text-indigo-300 ${
                          !alert.isRead ? 'font-semibold text-white' : 'font-medium text-slate-200'
                        }`}
                      >
                        {alert.title}
                      </button>
                      <p className="mt-0.5 max-w-sm truncate text-xs text-slate-400">
                        {alert.message}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-xs text-slate-300">
                        {ALERT_TYPE_LABELS[alert.alertType] || alert.alertType}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      {renderRelatedEntity(alert)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <RiskBadge level={alert.severity} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-400">
                      {new Date(alert.createdAt).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      {alert.isRead ? (
                        <span className="text-xs text-slate-500">Read</span>
                      ) : (
                        <span className="rounded-full border border-indigo-500/40 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                          Unread
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedAlert(alert)}
                          className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                        >
                          View
                        </button>
                        {!alert.isRead ? (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleMarkRead(alert._id)}
                            className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50"
                          >
                            Read
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleDismiss(alert._id)}
                          className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                        >
                          Dismiss
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagination.total > 0 ? (
        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3 text-sm text-slate-400">
          <span>{pagination.total} alert(s) matching filters</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!pagination.hasPrevPage || loading}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-50"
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
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      <AlertDetailModal
        alert={selectedAlert}
        busy={actionBusy}
        onClose={() => setSelectedAlert(null)}
        onMarkRead={handleMarkRead}
        onDismiss={handleDismiss}
        onNavigate={onNavigate}
      />
    </main>
  );
}
