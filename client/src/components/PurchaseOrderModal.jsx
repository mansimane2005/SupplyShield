import { useEffect, useState } from 'react';
import { fetchProducts, fetchProductById } from '../services/productService.js';
import { fetchSuppliers } from '../services/supplierService.js';
import { createPurchaseOrder } from '../services/purchaseOrderService.js';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

export default function PurchaseOrderModal({
  isOpen,
  prefill = null,
  onClose,
  onCreated,
}) {
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [productId, setProductId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState(0);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loadingPrice, setLoadingPrice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isFromRecommendation = Boolean(prefill?.productId);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setError('');
    setConfirmed(false);

    const init = async () => {
      if (isFromRecommendation) {
        setProductId(prefill.productId);
        setSupplierId(prefill.supplier?._id || '');
        setQuantity(String(Math.max(1, Math.ceil(Number(prefill.recommendedReorderQuantity) || 1))));
        setUnitPrice(Number(prefill.unitPrice) || 0);
        setExpectedDeliveryDate('');
        setNotes(
          `Replenishment order from Risk Intelligence recommendation (${prefill.riskLevel} risk).`
        );

        // Fetch live authoritative unit price from MongoDB
        setLoadingPrice(true);
        try {
          const res = await fetchProductById(prefill.productId);
          if (active && res.data) {
            setUnitPrice(Number(res.data.unitPrice) || 0);
            if (!prefill.supplier?._id && res.data.supplier?._id) {
              setSupplierId(res.data.supplier._id);
            }
          }
        } catch {
          // Keep prefilled unitPrice if live refresh fails; server still enforces DB price
        } finally {
          if (active) setLoadingPrice(false);
        }
        return;
      }

      setProductId('');
      setSupplierId('');
      setQuantity('1');
      setUnitPrice(0);
      setExpectedDeliveryDate('');
      setNotes('');
      setLoadingOptions(true);
      try {
        const [prodRes, supRes] = await Promise.all([
          fetchProducts({ page: 1, limit: 100, sortBy: 'productName', sortOrder: 'asc' }),
          fetchSuppliers({ page: 1, limit: 100, sortBy: 'supplierName', sortOrder: 'asc' }),
        ]);
        if (active) {
          setProducts(prodRes.data || []);
          setSuppliers(supRes.data || []);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              err.message ||
              'Failed to load products and suppliers.'
          );
        }
      } finally {
        if (active) setLoadingOptions(false);
      }
    };

    init();
    return () => {
      active = false;
    };
  }, [isOpen, prefill, isFromRecommendation]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleProductChange = (e) => {
    const selectedId = e.target.value;
    setProductId(selectedId);
    setConfirmed(false);
    setError('');
    const matched = products.find((p) => p._id === selectedId);
    if (matched) {
      setUnitPrice(Number(matched.unitPrice) || 0);
      setSupplierId(
        typeof matched.supplier === 'object' && matched.supplier !== null
          ? matched.supplier._id
          : matched.supplier || ''
      );
    } else {
      setUnitPrice(0);
      setSupplierId('');
    }
  };

  const parsedQty = Number(quantity);
  const validQty = Number.isInteger(parsedQty) && parsedQty >= 1 ? parsedQty : 0;
  const subtotal = Math.round(validQty * unitPrice * 100) / 100;
  const totalAmount = subtotal;
  const missingSupplierForPrefill = isFromRecommendation && !supplierId;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!productId) {
      setError('Please select a product.');
      return;
    }
    if (!supplierId) {
      setError('A supplier must be assigned before creating a purchase order.');
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      setError('Order quantity must be a whole number of at least 1 unit.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm the order details before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await createPurchaseOrder({
        product: productId,
        supplier: supplierId,
        quantity: parsedQty,
        ...(expectedDeliveryDate ? { expectedDeliveryDate } : {}),
        notes: notes.trim(),
        source: isFromRecommendation ? 'RECOMMENDATION' : 'MANUAL',
      });
      onCreated?.(response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to create purchase order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="po-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 id="po-modal-title" className="text-lg font-semibold text-white">
              Create Purchase Order
            </h2>
            <p className="text-xs text-slate-400">
              {isFromRecommendation
                ? 'Prefilled from SupplyShield Reorder Recommendation.'
                : 'Create a purchase order for an inventory product.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-sm text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
            aria-label="Close purchase order modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5" noValidate>
          {error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {missingSupplierForPrefill ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              This product does not have an assigned supplier. Please assign a supplier
              in Inventory Management before creating a purchase order.
            </div>
          ) : null}

          {loadingOptions ? (
            <p className="py-4 text-center text-sm text-slate-400">
              Loading products and suppliers...
            </p>
          ) : (
            <>
              {/* Product */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-300">
                  Product <span className="text-rose-400">*</span>
                </label>
                {isFromRecommendation ? (
                  <div className="rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white">
                    {prefill.productName}{' '}
                    <span className="ml-1 font-mono text-xs text-slate-400">
                      ({prefill.sku})
                    </span>
                  </div>
                ) : (
                  <select
                    value={productId}
                    onChange={handleProductChange}
                    disabled={submitting}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="">Select product...</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.productName} ({p.sku})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Supplier */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-300">
                  Supplier <span className="text-rose-400">*</span>
                </label>
                {isFromRecommendation ? (
                  <div className="rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white">
                    {prefill.supplier ? (
                      <>
                        {prefill.supplier.supplierName}{' '}
                        <span className="ml-1 font-mono text-xs text-slate-400">
                          ({prefill.supplier.supplierCode})
                        </span>
                      </>
                    ) : (
                      <span className="text-amber-300">No supplier assigned</span>
                    )}
                  </div>
                ) : (
                  <select
                    value={supplierId}
                    onChange={(e) => {
                      setSupplierId(e.target.value);
                      setConfirmed(false);
                    }}
                    disabled={submitting}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="">Select supplier...</option>
                    {suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.supplierName} ({s.supplierCode})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Quantity & Unit Price */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="po-quantity" className="block text-sm font-medium text-slate-300">
                    Order Quantity (units) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="po-quantity"
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value);
                      setConfirmed(false);
                      if (error) setError('');
                    }}
                    disabled={submitting}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                  />
                  {isFromRecommendation ? (
                    <p className="text-[11px] text-slate-500">
                      Recommended: {prefill.recommendedReorderQuantity} units (editable)
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-300">
                    Unit Price
                  </label>
                  <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200">
                    {loadingPrice
                      ? 'Fetching live price...'
                      : currencyFormatter.format(unitPrice)}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Authoritative price from MongoDB product record
                  </p>
                </div>
              </div>

              {/* Totals Summary */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between text-slate-400">
                  <span>Subtotal ({validQty} × {currencyFormatter.format(unitPrice)})</span>
                  <span className="font-medium text-slate-200">
                    {currencyFormatter.format(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-base font-semibold text-white">
                  <span>Total Amount</span>
                  <span className="text-indigo-300">
                    {currencyFormatter.format(totalAmount)}
                  </span>
                </div>
              </div>

              {/* Expected Delivery Date & Notes */}
              <div className="space-y-1.5">
                <label
                  htmlFor="po-expected-date"
                  className="block text-sm font-medium text-slate-300"
                >
                  Expected Delivery Date{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (optional; defaults to supplier lead time)
                  </span>
                </label>
                <input
                  id="po-expected-date"
                  type="date"
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                  disabled={submitting}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label htmlFor="po-notes" className="block text-sm font-medium text-slate-300">
                  Notes <span className="text-xs font-normal text-slate-500">(optional)</span>
                </label>
                <textarea
                  id="po-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={submitting}
                  placeholder="Optional reference or delivery instructions"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              {/* Stock safety note + explicit confirmation */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs text-slate-400">
                Creating this purchase order will <strong className="text-slate-200">not</strong>{' '}
                deduct or modify inventory stock. Inventory is updated only once when the
                order is marked <strong className="text-slate-200">Delivered</strong>.
              </div>

              <label className="flex items-start gap-2.5 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => {
                    setConfirmed(e.target.checked);
                    if (error) setError('');
                  }}
                  disabled={submitting || missingSupplierForPrefill}
                  className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  I confirm creating this purchase order for{' '}
                  <strong className="text-white">{validQty} unit(s)</strong> totaling{' '}
                  <strong className="text-white">
                    {currencyFormatter.format(totalAmount)}
                  </strong>.
                </span>
              </label>
            </>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || loadingOptions || missingSupplierForPrefill || !confirmed}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Creating Order...' : 'Confirm & Create Purchase Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
