import { useCallback, useEffect, useState } from 'react';
import SupplierTable from '../components/SupplierTable.jsx';
import SupplierFormModal from '../components/SupplierFormModal.jsx';
import SupplierDeleteModal from '../components/SupplierDeleteModal.jsx';
import {
  fetchSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} from '../services/supplierService.js';

const DEFAULT_PAGINATION = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deletingSupplier, setDeletingSupplier] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchSuppliers({
        page,
        limit,
        search: debouncedSearch,
        category: categoryFilter,
        reliabilityTier: tierFilter,
      });
      setSuppliers(response.data || []);
      setPagination(response.pagination || DEFAULT_PAGINATION);
      setCategories(response.meta?.categories || []);
    } catch (err) {
      setSuppliers([]);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load suppliers.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, categoryFilter, tierFilter]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const handleOpenCreate = () => {
    setModalMode('create');
    setEditingSupplier(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (supplier) => {
    setModalMode('edit');
    setEditingSupplier(supplier);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingSupplier(null);
  };

  const handleSaveSupplier = async (payload) => {
    setSaving(true);
    try {
      if (modalMode === 'edit' && editingSupplier) {
        await updateSupplier(editingSupplier._id, payload);
        setSuccessMessage(`Updated "${payload.supplierName}" (${payload.supplierCode}).`);
      } else {
        await createSupplier(payload);
        setSuccessMessage(`Created "${payload.supplierName}" (${payload.supplierCode}).`);
      }
      setModalOpen(false);
      setEditingSupplier(null);
      await loadSuppliers();
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDelete = (supplier) => {
    setDeleteError('');
    setDeletingSupplier(supplier);
  };

  const handleConfirmDelete = async () => {
    if (!deletingSupplier) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteSupplier(deletingSupplier._id);
      const removedName = deletingSupplier.supplierName;
      const removedCode = deletingSupplier.supplierCode;
      setDeletingSupplier(null);
      setSuccessMessage(`Deleted "${removedName}" (${removedCode}).`);

      if (suppliers.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await loadSuppliers();
      }
    } catch (err) {
      setDeleteError(
        err.response?.data?.message ||
          err.message ||
          'Failed to delete supplier. Please try again.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setCategoryFilter('');
    setTierFilter('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(debouncedSearch || categoryFilter || tierFilter);
  const avgReliabilityOnPage =
    suppliers.length > 0
      ? Math.round(
          (suppliers.reduce((sum, s) => sum + (Number(s.reliabilityScore) || 0), 0) /
            suppliers.length) *
            10
        ) / 10
      : null;

  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Supplier Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track suppliers, lead times, delivery performance, and explainable reliability
            scores (70% delivery rate, 30% quality rating).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadSuppliers}
            disabled={loading}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
          >
            + Add Supplier
          </button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Matching Suppliers
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">{pagination.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Categories
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">{categories.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Avg Reliability (Page)
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {avgReliabilityOnPage !== null ? `${avgReliabilityOnPage}/100` : '—'}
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

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="supplier-search" className="sr-only">
            Search suppliers
          </label>
          <input
            id="supplier-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by supplier name, code, contact, email, or category..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div className="w-full sm:w-44">
          <label htmlFor="supplier-category-filter" className="sr-only">
            Filter by category
          </label>
          <select
            id="supplier-category-filter"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full sm:w-44">
          <label htmlFor="supplier-tier-filter" className="sr-only">
            Filter by reliability tier
          </label>
          <select
            id="supplier-tier-filter"
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="">All Reliability</option>
            <option value="high">High (≥ 85)</option>
            <option value="moderate">Moderate (65–84)</option>
            <option value="low">Low (&lt; 65)</option>
          </select>
        </div>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Clear Filters
          </button>
        ) : null}
      </section>

      <SupplierTable
        suppliers={suppliers}
        loading={loading}
        hasActiveFilters={hasActiveFilters}
        onEdit={handleOpenEdit}
        onDelete={handleOpenDelete}
        onAddSupplier={handleOpenCreate}
        onClearFilters={handleClearFilters}
      />

      {pagination.total > 0 ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3.5 text-sm text-slate-400">
          <div>
            Showing <span className="font-medium text-white">{startItem}</span>–
            <span className="font-medium text-white">{endItem}</span> of{' '}
            <span className="font-medium text-white">{pagination.total}</span> suppliers
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-400">
              Rows per page
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={!pagination.hasPrevPage || loading}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-xs text-slate-300">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((prev) => prev + 1)}
                disabled={!pagination.hasNextPage || loading}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <SupplierFormModal
        isOpen={modalOpen}
        mode={modalMode}
        supplier={editingSupplier}
        categories={categories}
        submitting={saving}
        onClose={handleCloseModal}
        onSubmit={handleSaveSupplier}
      />

      <SupplierDeleteModal
        supplier={deletingSupplier}
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) setDeletingSupplier(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </main>
  );
}
