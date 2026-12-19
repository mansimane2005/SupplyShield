import { useEffect } from 'react';
import RiskBadge from './RiskBadge.jsx';

const ALERT_TYPE_LABELS = {
  LOW_STOCK: 'Low Stock',
  HIGH_STOCKOUT_RISK: 'High Stockout Risk',
  SUPPLIER_RISK: 'Supplier Risk',
  PURCHASE_ORDER_DELAY: 'PO Delay',
  REORDER_REQUIRED: 'Reorder Required',
};

export default function AlertDetailModal({
  alert,
  busy = false,
  onClose,
  onMarkRead,
  onDismiss,
  onNavigate,
}) {
  useEffect(() => {
    if (!alert) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [alert, busy, onClose]);

  if (!alert) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge level={alert.severity} size="md" />
              <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                {ALERT_TYPE_LABELS[alert.alertType] || alert.alertType}
              </span>
              {!alert.isRead ? (
                <span className="rounded-full border border-indigo-500/40 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                  Unread
                </span>
              ) : null}
            </div>
            <h2 id="alert-detail-title" className="text-lg font-semibold text-white">
              {alert.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-sm text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label="Close alert detail"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-sm">
          <p className="leading-relaxed text-slate-200">{alert.message}</p>

          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
            {alert.relatedProduct ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Related Product</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate?.('inventory');
                  }}
                  className="font-medium text-indigo-300 hover:underline"
                >
                  {alert.relatedProduct.productName} ({alert.relatedProduct.sku})
                </button>
              </div>
            ) : null}
            {alert.relatedSupplier ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Related Supplier</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate?.('suppliers');
                  }}
                  className="font-medium text-indigo-300 hover:underline"
                >
                  {alert.relatedSupplier.supplierName} ({alert.relatedSupplier.supplierCode})
                </button>
              </div>
            ) : null}
            {alert.relatedPurchaseOrder ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Related Purchase Order</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate?.('purchase-orders');
                  }}
                  className="font-mono font-medium text-indigo-300 hover:underline"
                >
                  {alert.relatedPurchaseOrder.orderNumber}
                </button>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-2 pt-1 text-slate-500">
              <span>Created</span>
              <span>{new Date(alert.createdAt).toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span>Last Evaluated</span>
              <span>
                {new Date(alert.lastEvaluatedAt || alert.updatedAt).toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-800 px-6 py-4">
          {!alert.isRead ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onMarkRead?.(alert._id)}
              className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20 disabled:opacity-50"
            >
              Mark as Read
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => onDismiss?.(alert._id)}
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            Dismiss Alert
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
