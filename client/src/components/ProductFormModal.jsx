import { useEffect, useState } from 'react';
import { CURRENCY_SYMBOL } from '../utils/currency.js';

const INITIAL_FORM = {
  productName: '',
  sku: '',
  category: '',
  description: '',
  currentStock: '0',
  minimumStock: '0',
  averageDailyDemand: '0',
  unitPrice: '0',
  supplier: '',
};

const toFormState = (product) => {
  if (!product) return { ...INITIAL_FORM };
  const supplierId =
    typeof product.supplier === 'object' && product.supplier !== null
      ? product.supplier._id ?? ''
      : product.supplier ?? '';
  return {
    productName: product.productName ?? '',
    sku: product.sku ?? '',
    category: product.category ?? '',
    description: product.description ?? '',
    currentStock: String(product.currentStock ?? 0),
    minimumStock: String(product.minimumStock ?? 0),
    averageDailyDemand: String(product.averageDailyDemand ?? 0),
    unitPrice: String(product.unitPrice ?? 0),
    supplier: supplierId,
  };
};

const validateForm = (form) => {
  const errors = {};

  if (!form.productName.trim()) {
    errors.productName = 'Product name is required.';
  } else if (form.productName.trim().length > 150) {
    errors.productName = 'Product name cannot exceed 150 characters.';
  }

  if (!form.sku.trim()) {
    errors.sku = 'SKU is required.';
  } else if (form.sku.trim().length > 64) {
    errors.sku = 'SKU cannot exceed 64 characters.';
  }

  if (!form.category.trim()) {
    errors.category = 'Category is required.';
  } else if (form.category.trim().length > 80) {
    errors.category = 'Category cannot exceed 80 characters.';
  }

  if (form.description.trim().length > 1000) {
    errors.description = 'Description cannot exceed 1000 characters.';
  }

  const numericChecks = [
    { key: 'currentStock', label: 'Current stock' },
    { key: 'minimumStock', label: 'Minimum stock' },
    { key: 'averageDailyDemand', label: 'Average daily demand' },
    { key: 'unitPrice', label: 'Unit price' },
  ];

  for (const field of numericChecks) {
    const raw = form[field.key];
    if (raw === '' || raw === null || raw === undefined) {
      errors[field.key] = `${field.label} is required.`;
      continue;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      errors[field.key] = `${field.label} must be a valid number.`;
    } else if (num < 0) {
      errors[field.key] = `${field.label} cannot be negative.`;
    }
  }

  return errors;
};

export default function ProductFormModal({
  isOpen,
  mode = 'create',
  product = null,
  categories = [],
  suppliers = [],
  submitting = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(toFormState(product));
      setFieldErrors({});
      setFormError('');
    }
  }, [isOpen, product]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const isEdit = mode === 'edit';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (formError) setFormError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = validateForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    const payload = {
      productName: form.productName.trim(),
      sku: form.sku.trim().toUpperCase(),
      category: form.category.trim(),
      description: form.description.trim(),
      currentStock: Number(form.currentStock),
      minimumStock: Number(form.minimumStock),
      averageDailyDemand: Number(form.averageDailyDemand),
      unitPrice: Number(form.unitPrice),
      supplier: form.supplier || null,
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      const responseData = err?.response?.data;
      if (responseData?.errors && typeof responseData.errors === 'object') {
        setFieldErrors(responseData.errors);
      }
      setFormError(
        responseData?.message ||
          err?.message ||
          'Failed to save product. Please try again.'
      );
    }
  };

  const inputClass = (name) =>
    `w-full rounded-lg border bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:ring-2 ${
      fieldErrors[name]
        ? 'border-rose-500/70 focus:border-rose-500 focus:ring-rose-500/30'
        : 'border-slate-700 focus:border-indigo-500 focus:ring-indigo-500/30'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 id="product-modal-title" className="text-lg font-semibold text-white">
              {isEdit ? 'Edit Product' : 'Add Product'}
            </h2>
            <p className="text-xs text-slate-400">
              {isEdit
                ? 'Update inventory details and stock thresholds.'
                : 'Add a new SKU to the SupplyShield inventory database.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-sm text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5" noValidate>
          {formError ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {formError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="productName" className="block text-sm font-medium text-slate-300">
                Product Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="productName"
                name="productName"
                type="text"
                value={form.productName}
                onChange={handleChange}
                placeholder="Enter product name"
                className={inputClass('productName')}
                disabled={submitting}
                required
              />
              {fieldErrors.productName ? (
                <p className="text-xs text-rose-400">{fieldErrors.productName}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sku" className="block text-sm font-medium text-slate-300">
                SKU <span className="text-rose-400">*</span>
              </label>
              <input
                id="sku"
                name="sku"
                type="text"
                value={form.sku}
                onChange={handleChange}
                placeholder="e.g. SKU-1001"
                className={`${inputClass('sku')} font-mono uppercase`}
                disabled={submitting}
                required
              />
              {fieldErrors.sku ? (
                <p className="text-xs text-rose-400">{fieldErrors.sku}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="category" className="block text-sm font-medium text-slate-300">
                Category <span className="text-rose-400">*</span>
              </label>
              <input
                id="category"
                name="category"
                type="text"
                list="existing-categories"
                value={form.category}
                onChange={handleChange}
                placeholder="Enter or choose category"
                className={inputClass('category')}
                disabled={submitting}
                required
              />
              {categories.length > 0 ? (
                <datalist id="existing-categories">
                  {categories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              ) : null}
              {fieldErrors.category ? (
                <p className="text-xs text-rose-400">{fieldErrors.category}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="description" className="block text-sm font-medium text-slate-300">
                Description
              </label>
              <textarea
                id="description"
                name="description"
                rows={3}
                value={form.description}
                onChange={handleChange}
                placeholder="Optional product notes or specifications"
                className={inputClass('description')}
                disabled={submitting}
              />
              {fieldErrors.description ? (
                <p className="text-xs text-rose-400">{fieldErrors.description}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="currentStock" className="block text-sm font-medium text-slate-300">
                Current Stock
              </label>
              <input
                id="currentStock"
                name="currentStock"
                type="number"
                min="0"
                step="any"
                value={form.currentStock}
                onChange={handleChange}
                className={inputClass('currentStock')}
                disabled={submitting}
              />
              {fieldErrors.currentStock ? (
                <p className="text-xs text-rose-400">{fieldErrors.currentStock}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="minimumStock" className="block text-sm font-medium text-slate-300">
                Minimum Stock
              </label>
              <input
                id="minimumStock"
                name="minimumStock"
                type="number"
                min="0"
                step="any"
                value={form.minimumStock}
                onChange={handleChange}
                className={inputClass('minimumStock')}
                disabled={submitting}
              />
              {fieldErrors.minimumStock ? (
                <p className="text-xs text-rose-400">{fieldErrors.minimumStock}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="averageDailyDemand" className="block text-sm font-medium text-slate-300">
                Average Daily Demand
              </label>
              <input
                id="averageDailyDemand"
                name="averageDailyDemand"
                type="number"
                min="0"
                step="any"
                value={form.averageDailyDemand}
                onChange={handleChange}
                className={inputClass('averageDailyDemand')}
                disabled={submitting}
              />
              {fieldErrors.averageDailyDemand ? (
                <p className="text-xs text-rose-400">{fieldErrors.averageDailyDemand}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="unitPrice" className="block text-sm font-medium text-slate-300">
                Unit Price ({CURRENCY_SYMBOL})
              </label>
              <input
                id="unitPrice"
                name="unitPrice"
                type="number"
                min="0"
                step="0.01"
                value={form.unitPrice}
                onChange={handleChange}
                className={inputClass('unitPrice')}
                disabled={submitting}
              />
              {fieldErrors.unitPrice ? (
                <p className="text-xs text-rose-400">{fieldErrors.unitPrice}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="supplier" className="block text-sm font-medium text-slate-300">
                Supplier <span className="text-xs font-normal text-slate-500">(optional)</span>
              </label>
              <select
                id="supplier"
                name="supplier"
                value={form.supplier}
                onChange={handleChange}
                className={inputClass('supplier')}
                disabled={submitting}
              >
                <option value="">No supplier assigned</option>
                {suppliers.map((sup) => (
                  <option key={sup._id} value={sup._id}>
                    {sup.supplierName} ({sup.supplierCode})
                  </option>
                ))}
              </select>
              {fieldErrors.supplier ? (
                <p className="text-xs text-rose-400">{fieldErrors.supplier}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? isEdit
                  ? 'Updating...'
                  : 'Creating...'
                : isEdit
                  ? 'Save Changes'
                  : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
