import { useCallback, useEffect, useState } from 'react';
import ProductTable from '../components/ProductTable.jsx';
import ProductFormModal from '../components/ProductFormModal.jsx';
import DeleteConfirmModal from '../components/DeleteConfirmModal.jsx';
import {
  fetchProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../services/productService.js';
import { fetchSuppliers } from '../services/supplierService.js';

const DEFAULT_PAGINATION = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export default function InventoryPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingProduct, setEditingProduct] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState(null);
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

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchProducts({
        page,
        limit,
        search: debouncedSearch,
        category: categoryFilter,
      });
      setProducts(response.data || []);
      setPagination(response.pagination || DEFAULT_PAGINATION);
      setCategories(response.meta?.categories || []);
    } catch (err) {
      setProducts([]);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load inventory products.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, categoryFilter]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    let active = true;
    fetchSuppliers({ page: 1, limit: 100, sortBy: 'supplierName', sortOrder: 'asc' })
      .then((res) => {
        if (active) setSuppliers(res.data || []);
      })
      .catch(() => {
        if (active) setSuppliers([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenCreate = () => {
    setModalMode('create');
    setEditingProduct(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (product) => {
    setModalMode('edit');
    setEditingProduct(product);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleSaveProduct = async (payload) => {
    setSaving(true);
    try {
      if (modalMode === 'edit' && editingProduct) {
        await updateProduct(editingProduct._id, payload);
        setSuccessMessage(`Updated "${payload.productName}" (${payload.sku}).`);
      } else {
        await createProduct(payload);
        setSuccessMessage(`Created "${payload.productName}" (${payload.sku}).`);
      }
      setModalOpen(false);
      setEditingProduct(null);
      await loadProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDelete = (product) => {
    setDeleteError('');
    setDeletingProduct(product);
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteProduct(deletingProduct._id);
      const removedName = deletingProduct.productName;
      const removedSku = deletingProduct.sku;
      setDeletingProduct(null);
      setSuccessMessage(`Deleted "${removedName}" (${removedSku}).`);

      if (products.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await loadProducts();
      }
    } catch (err) {
      setDeleteError(
        err.response?.data?.message ||
          err.message ||
          'Failed to delete product. Please try again.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setCategoryFilter('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(debouncedSearch || categoryFilter);
  const lowOrOutOnPage = products.filter(
    (item) => item.currentStock <= item.minimumStock
  ).length;
  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Create, monitor, search, and update products stored in MongoDB Atlas.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadProducts}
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
            + Add Product
          </button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Matching Products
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
            Low / Out of Stock (Page)
          </p>
          <p
            className={`mt-2 text-2xl font-semibold ${
              lowOrOutOnPage > 0 ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {lowOrOutOnPage}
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
          <label htmlFor="inventory-search" className="sr-only">
            Search products
          </label>
          <input
            id="inventory-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by product name, SKU, category, or description..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div className="w-full sm:w-52">
          <label htmlFor="inventory-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="inventory-category"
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

      <ProductTable
        products={products}
        loading={loading}
        hasActiveFilters={hasActiveFilters}
        onEdit={handleOpenEdit}
        onDelete={handleOpenDelete}
        onAddProduct={handleOpenCreate}
        onClearFilters={handleClearFilters}
      />

      {pagination.total > 0 ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3.5 text-sm text-slate-400">
          <div>
            Showing <span className="font-medium text-white">{startItem}</span>–
            <span className="font-medium text-white">{endItem}</span> of{' '}
            <span className="font-medium text-white">{pagination.total}</span> products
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

      <ProductFormModal
        isOpen={modalOpen}
        mode={modalMode}
        product={editingProduct}
        categories={categories}
        suppliers={suppliers}
        submitting={saving}
        onClose={handleCloseModal}
        onSubmit={handleSaveProduct}
      />

      <DeleteConfirmModal
        product={deletingProduct}
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) setDeletingProduct(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </main>
  );
}
