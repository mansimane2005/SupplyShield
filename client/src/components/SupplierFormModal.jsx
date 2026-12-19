import { useEffect, useState } from 'react';
import ReliabilityBadge from './ReliabilityBadge.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INITIAL_FORM = {
  supplierName: '',
  supplierCode: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: '',
  category: '',
  averageLeadTimeDays: '0',
  onTimeDeliveryRate: '0',
  qualityRating: '0',
};

const toFormState = (supplier) => {
  if (!supplier) return { ...INITIAL_FORM };
  return {
    supplierName: supplier.supplierName ?? '',
    supplierCode: supplier.supplierCode ?? '',
    contactPerson: supplier.contactPerson ?? '',
    email: supplier.email ?? '',
    phone: supplier.phone ?? '',
    address: supplier.address ?? '',
    category: supplier.category ?? '',
    averageLeadTimeDays: String(supplier.averageLeadTimeDays ?? 0),
    onTimeDeliveryRate: String(supplier.onTimeDeliveryRate ?? 0),
    qualityRating: String(supplier.qualityRating ?? 0),
  };
};

const previewReliability = (deliveryInput, qualityInput) => {
  const delivery = Math.min(100, Math.max(0, Number(deliveryInput) || 0));
  const quality = Math.min(5, Math.max(0, Number(qualityInput) || 0));
  const deliveryContribution = Math.round(delivery * 0.7 * 100) / 100;
  const qualityContribution = Math.round(((quality / 5) * 100 * 0.3) * 100) / 100;
  return {
    score: Math.round((deliveryContribution + qualityContribution) * 100) / 100,
    deliveryContribution,
    qualityContribution,
  };
};

const validateForm = (form) => {
  const errors = {};

  if (!form.supplierName.trim()) {
    errors.supplierName = 'Supplier name is required.';
  } else if (form.supplierName.trim().length > 150) {
    errors.supplierName = 'Supplier name cannot exceed 150 characters.';
  }

  if (!form.supplierCode.trim()) {
    errors.supplierCode = 'Supplier code is required.';
  } else if (form.supplierCode.trim().length > 64) {
    errors.supplierCode = 'Supplier code cannot exceed 64 characters.';
  }

  if (form.email.trim() && !EMAIL_REGEX.test(form.email.trim())) {
    errors.email = 'Please provide a valid email address.';
  }

  const numericChecks = [
    { key: 'averageLeadTimeDays', label: 'Average lead time', min: 0 },
    { key: 'onTimeDeliveryRate', label: 'On-time delivery rate', min: 0, max: 100 },
    { key: 'qualityRating', label: 'Quality rating', min: 0, max: 5 },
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
    } else if (num < field.min) {
      errors[field.key] =
        field.max !== undefined
          ? `${field.label} must be between ${field.min} and ${field.max}.`
          : `${field.label} cannot be negative.`;
    } else if (field.max !== undefined && num > field.max) {
      errors[field.key] = `${field.label} must be between ${field.min} and ${field.max}.`;
    }
  }

  return errors;
};

export default function SupplierFormModal({
  isOpen,
  mode = 'create',
  supplier = null,
  categories = [],
  submitting = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(toFormState(supplier));
      setFieldErrors({});
      setFormError('');
    }
  }, [isOpen, supplier]);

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
  const liveScore = previewReliability(form.onTimeDeliveryRate, form.qualityRating);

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
      supplierName: form.supplierName.trim(),
      supplierCode: form.supplierCode.trim().toUpperCase(),
      contactPerson: form.contactPerson.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      category: form.category.trim(),
      averageLeadTimeDays: Number(form.averageLeadTimeDays),
      onTimeDeliveryRate: Number(form.onTimeDeliveryRate),
      qualityRating: Number(form.qualityRating),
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
          'Failed to save supplier. Please try again.'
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
      aria-labelledby="supplier-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 id="supplier-modal-title" className="text-lg font-semibold text-white">
              {isEdit ? 'Edit Supplier' : 'Add Supplier'}
            </h2>
            <p className="text-xs text-slate-400">
              {isEdit
                ? 'Update contact details and performance metrics.'
                : 'Register a supplier in SupplyShield to track reliability and link products.'}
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
              <label htmlFor="supplierName" className="block text-sm font-medium text-slate-300">
                Supplier Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="supplierName"
                name="supplierName"
                type="text"
                value={form.supplierName}
                onChange={handleChange}
                placeholder="Enter supplier company name"
                className={inputClass('supplierName')}
                disabled={submitting}
                required
              />
              {fieldErrors.supplierName ? (
                <p className="text-xs text-rose-400">{fieldErrors.supplierName}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="supplierCode" className="block text-sm font-medium text-slate-300">
                Supplier Code <span className="text-rose-400">*</span>
              </label>
              <input
                id="supplierCode"
                name="supplierCode"
                type="text"
                value={form.supplierCode}
                onChange={handleChange}
                placeholder="e.g. SUP-001"
                className={`${inputClass('supplierCode')} font-mono uppercase`}
                disabled={submitting}
                required
              />
              {fieldErrors.supplierCode ? (
                <p className="text-xs text-rose-400">{fieldErrors.supplierCode}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="supplierCategory" className="block text-sm font-medium text-slate-300">
                Category
              </label>
              <input
                id="supplierCategory"
                name="category"
                type="text"
                list="existing-supplier-categories"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Raw Materials, Packaging"
                className={inputClass('category')}
                disabled={submitting}
              />
              {categories.length > 0 ? (
                <datalist id="existing-supplier-categories">
                  {categories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              ) : null}
              {fieldErrors.category ? (
                <p className="text-xs text-rose-400">{fieldErrors.category}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contactPerson" className="block text-sm font-medium text-slate-300">
                Contact Person
              </label>
              <input
                id="contactPerson"
                name="contactPerson"
                type="text"
                value={form.contactPerson}
                onChange={handleChange}
                placeholder="Primary contact name"
                className={inputClass('contactPerson')}
                disabled={submitting}
              />
              {fieldErrors.contactPerson ? (
                <p className="text-xs text-rose-400">{fieldErrors.contactPerson}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm font-medium text-slate-300">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="contact@supplier.com"
                className={inputClass('email')}
                disabled={submitting}
              />
              {fieldErrors.email ? (
                <p className="text-xs text-rose-400">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="phone" className="block text-sm font-medium text-slate-300">
                Phone
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="+1-555-0100"
                className={inputClass('phone')}
                disabled={submitting}
              />
              {fieldErrors.phone ? (
                <p className="text-xs text-rose-400">{fieldErrors.phone}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="averageLeadTimeDays" className="block text-sm font-medium text-slate-300">
                Avg Lead Time (days)
              </label>
              <input
                id="averageLeadTimeDays"
                name="averageLeadTimeDays"
                type="number"
                min="0"
                step="any"
                value={form.averageLeadTimeDays}
                onChange={handleChange}
                className={inputClass('averageLeadTimeDays')}
                disabled={submitting}
              />
              {fieldErrors.averageLeadTimeDays ? (
                <p className="text-xs text-rose-400">{fieldErrors.averageLeadTimeDays}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="address" className="block text-sm font-medium text-slate-300">
                Address
              </label>
              <textarea
                id="address"
                name="address"
                rows={2}
                value={form.address}
                onChange={handleChange}
                placeholder="Facility or mailing address"
                className={inputClass('address')}
                disabled={submitting}
              />
              {fieldErrors.address ? (
                <p className="text-xs text-rose-400">{fieldErrors.address}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="onTimeDeliveryRate" className="block text-sm font-medium text-slate-300">
                On-Time Delivery Rate (0–100%)
              </label>
              <input
                id="onTimeDeliveryRate"
                name="onTimeDeliveryRate"
                type="number"
                min="0"
                max="100"
                step="any"
                value={form.onTimeDeliveryRate}
                onChange={handleChange}
                className={inputClass('onTimeDeliveryRate')}
                disabled={submitting}
              />
              {fieldErrors.onTimeDeliveryRate ? (
                <p className="text-xs text-rose-400">{fieldErrors.onTimeDeliveryRate}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="qualityRating" className="block text-sm font-medium text-slate-300">
                Quality Rating (0–5)
              </label>
              <input
                id="qualityRating"
                name="qualityRating"
                type="number"
                min="0"
                max="5"
                step="0.1"
                value={form.qualityRating}
                onChange={handleChange}
                className={inputClass('qualityRating')}
                disabled={submitting}
              />
              {fieldErrors.qualityRating ? (
                <p className="text-xs text-rose-400">{fieldErrors.qualityRating}</p>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Calculated Reliability Score Preview
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  70% On-Time Delivery ({liveScore.deliveryContribution}) + 30% Quality (
                  {liveScore.qualityContribution})
                </p>
              </div>
              <ReliabilityBadge score={liveScore.score} breakdown={liveScore} />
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
                  : 'Create Supplier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
