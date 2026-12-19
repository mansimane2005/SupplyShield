import { useCallback, useEffect, useState } from 'react';
import PurchaseOrderModal from '../components/PurchaseOrderModal.jsx';
import {
  fetchPurchaseOrders,
  updatePurchaseOrderStatus,
} from '../services/purchaseOrderService.js';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

const STATUS_BADGES = {
  PENDING: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  APPROVED: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  ORDERED: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  DELIVERED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  CANCELLED: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
};

const DEFAULT_PAGINATION = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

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

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchPurchaseOrders({
        page,
        limit: 10,
        status: statusFilter,
        search: debouncedSearch,
      });
      setOrders(response.data || []);
      setPagination(response.pagination || DEFAULT_PAGINATION);
    } catch (err) {
      setOrders([]);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load purchase orders.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (order, nextStatus) => {
    setUpdatingId(order._id);
    setError('');
    try {
      await updatePurchaseOrderStatus(order._id, nextStatus);
      setSuccessMessage(
        nextStatus === 'DELIVERED'
          ? `Order ${order.orderNumber} marked Delivered (+${order.quantity} units added to stock).`
          : `Order ${order.orderNumber} updated to ${nextStatus}.`
      );
      await loadOrders();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to update purchase order status.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOrderCreated = async (order) => {
    setModalOpen(false);
    setSuccessMessage(`Created purchase order ${order.orderNumber} (${order.quantity} units).`);
    setPage(1);
    await loadOrders();
  };

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Purchase Orders
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track replenishment orders. Stock is never deducted on creation and is
            replenished once when marked Delivered.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
          >
            + New Purchase Order
          </button>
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

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="min-w-[220px] flex-1">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by order #, product, SKU, or supplier..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="ORDERED">ORDERED</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </section>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
          Loading purchase orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
          <h3 className="text-base font-semibold text-white">No purchase orders yet</h3>
          <p className="mt-2 text-sm text-slate-400">
            Create an order directly from Risk Intelligence recommendations or click
            + New Purchase Order above.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
              <thead className="bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Order #</th>
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Supplier</th>
                  <th className="px-4 py-3.5 text-right">Qty</th>
                  <th className="px-4 py-3.5 text-right">Unit Price</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                  <th className="px-4 py-3.5">Expected</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Source</th>
                  <th className="px-4 py-3.5 text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {orders.map((order) => {
                  const isBusy = updatingId === order._id;
                  const isClosed =
                    order.status === 'DELIVERED' || order.status === 'CANCELLED';
                  return (
                    <tr key={order._id} className="transition hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-200">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-white">
                          {order.product?.productName || 'Unknown product'}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {order.product?.sku || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-300">
                        {order.supplier?.supplierName || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium text-white">
                        {order.quantity}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-300">
                        {currencyFormatter.format(order.unitPrice)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-white">
                        {currencyFormatter.format(order.totalAmount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-300">
                        {order.expectedDeliveryDate
                          ? new Date(order.expectedDeliveryDate).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_BADGES[order.status] || STATUS_BADGES.PENDING
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-400">
                        {order.source === 'RECOMMENDATION' ? 'Recommendation' : 'Manual'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        {isClosed ? (
                          <span className="text-xs text-slate-500">
                            {order.stockApplied ? 'Stock applied' : 'Closed'}
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {order.status === 'PENDING' ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleStatusChange(order, 'ORDERED')}
                                className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/20 disabled:opacity-50"
                              >
                                Mark Ordered
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(order, 'DELIVERED')}
                              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              Mark Delivered
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(order, 'CANCELLED')}
                              className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagination.total > 0 ? (
        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3 text-sm text-slate-400">
          <span>
            {pagination.total} order(s) total
          </span>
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

      <PurchaseOrderModal
        isOpen={modalOpen}
        prefill={null}
        onClose={() => setModalOpen(false)}
        onCreated={handleOrderCreated}
      />
    </main>
  );
}
