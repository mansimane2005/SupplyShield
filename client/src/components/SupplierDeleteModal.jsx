import { useEffect } from 'react';

export default function SupplierDeleteModal({
  supplier,
  deleting = false,
  error = '',
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!supplier) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !deleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [supplier, deleting, onCancel]);

  if (!supplier) return null;

  const hasLinkedProducts = (supplier.productCount ?? 0) > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-delete-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <h2 id="supplier-delete-title" className="text-lg font-semibold text-white">
          Delete Supplier
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-white">{supplier.supplierName}</span>{' '}
          (<span className="font-mono text-slate-300">{supplier.supplierCode}</span>)?
        </p>

        {hasLinkedProducts ? (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            This supplier is currently linked to{' '}
            <span className="font-semibold">{supplier.productCount}</span> product(s).
            Deletion will be blocked until those products are reassigned or unlinked in
            Inventory.
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Delete Supplier'}
          </button>
        </div>
      </div>
    </div>
  );
}
