import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Supplier from '../models/Supplier.js';

const SUPPLIER_PUBLIC_FIELDS =
  'supplierName supplierCode reliabilityScore averageLeadTimeDays onTimeDeliveryRate qualityRating';

const ALLOWED_SORT_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'productName',
  'sku',
  'category',
  'currentStock',
  'minimumStock',
  'averageDailyDemand',
  'unitPrice',
]);

const NUMERIC_FIELDS = [
  { key: 'currentStock', label: 'Current stock' },
  { key: 'minimumStock', label: 'Minimum stock' },
  { key: 'averageDailyDemand', label: 'Average daily demand' },
  { key: 'unitPrice', label: 'Unit price' },
];

const createHttpError = (statusCode, message, errors = undefined) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (errors) {
    error.errors = errors;
  }
  return error;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureValidObjectId = (id, label = 'product ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, `Invalid ${label}: "${id}".`);
  }
};

const parseNonNegativeNumber = (value, label) => {
  if (
    value === '' ||
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && !value.trim())
  ) {
    return { valid: false, message: `${label} must be a valid number.` };
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return { valid: false, message: `${label} must be a valid finite number.` };
  }
  if (num < 0) {
    return { valid: false, message: `${label} cannot be negative.` };
  }
  return { valid: true, value: num };
};

const sanitizeAndValidatePayload = (body = {}, { isUpdate = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Request body must be a valid JSON object.');
  }

  const sanitized = {};
  const errors = {};

  // Required string fields
  const requiredStrings = [
    { key: 'productName', label: 'Product name', max: 150 },
    { key: 'sku', label: 'SKU', max: 64, uppercase: true },
    { key: 'category', label: 'Category', max: 80 },
  ];

  for (const field of requiredStrings) {
    const provided = Object.prototype.hasOwnProperty.call(body, field.key);
    if (!isUpdate || provided) {
      const raw = body[field.key];
      if (typeof raw !== 'string' || !raw.trim()) {
        errors[field.key] = `${field.label} is required.`;
      } else {
        let cleaned = raw.trim();
        if (cleaned.length > field.max) {
          errors[field.key] = `${field.label} cannot exceed ${field.max} characters.`;
        } else {
          if (field.uppercase) {
            cleaned = cleaned.toUpperCase();
          }
          sanitized[field.key] = cleaned;
        }
      }
    }
  }

  // Optional description
  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    const raw = body.description;
    if (raw === null || raw === undefined) {
      sanitized.description = '';
    } else if (typeof raw !== 'string') {
      errors.description = 'Description must be a string.';
    } else if (raw.trim().length > 1000) {
      errors.description = 'Description cannot exceed 1000 characters.';
    } else {
      sanitized.description = raw.trim();
    }
  }

  // Non-negative numeric fields
  for (const field of NUMERIC_FIELDS) {
    const provided = Object.prototype.hasOwnProperty.call(body, field.key);
    if (provided) {
      const parsed = parseNonNegativeNumber(body[field.key], field.label);
      if (!parsed.valid) {
        errors[field.key] = parsed.message;
      } else {
        sanitized[field.key] = parsed.value;
      }
    } else if (!isUpdate) {
      sanitized[field.key] = 0;
    }
  }

  // Optional supplier reference (prepared for future Supplier module)
  if (Object.prototype.hasOwnProperty.call(body, 'supplier')) {
    const raw = body.supplier;
    if (raw === null || raw === undefined || (typeof raw === 'string' && !raw.trim())) {
      sanitized.supplier = null;
    } else if (typeof raw === 'string' && mongoose.Types.ObjectId.isValid(raw.trim())) {
      sanitized.supplier = raw.trim();
    } else {
      errors.supplier = 'Supplier must be a valid MongoDB ObjectId or empty.';
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createHttpError(400, 'Validation failed.', errors);
  }

  if (isUpdate && Object.keys(sanitized).length === 0) {
    throw createHttpError(400, 'At least one valid product field must be provided for update.');
  }

  return sanitized;
};

const handleDuplicateSkuError = (error, sku) => {
  if (error?.code === 11000) {
    const existingSku = sku || error?.keyValue?.sku || '';
    const message = existingSku
      ? `A product with SKU "${existingSku}" already exists.`
      : 'A product with that SKU already exists.';
    throw createHttpError(409, message, { sku: message });
  }
  throw error;
};

const ensureSupplierExists = async (supplierId) => {
  if (!supplierId) return;
  const exists = await Supplier.exists({ _id: supplierId });
  if (!exists) {
    throw createHttpError(400, 'Referenced supplier does not exist.', {
      supplier: 'Referenced supplier does not exist.',
    });
  }
};

export const listProducts = async ({
  page = 1,
  limit = 10,
  search = '',
  category = '',
  sortBy = 'createdAt',
  sortOrder = 'desc',
} = {}) => {
  const parsedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));
  const safeSortBy = ALLOWED_SORT_FIELDS.has(sortBy) ? sortBy : 'createdAt';
  const safeSortOrder = sortOrder === 'asc' ? 1 : -1;

  const filter = {};

  if (typeof category === 'string' && category.trim()) {
    filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }

  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { productName: regex },
      { sku: regex },
      { category: regex },
      { description: regex },
    ];
  }

  const skip = (parsedPage - 1) * parsedLimit;

  const [products, total, categories] = await Promise.all([
    Product.find(filter)
      .populate('supplier', SUPPLIER_PUBLIC_FIELDS)
      .sort({ [safeSortBy]: safeSortOrder, _id: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Product.countDocuments(filter),
    Product.distinct('category'),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / parsedLimit);

  return {
    products,
    categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages,
      hasNextPage: parsedPage < totalPages,
      hasPrevPage: parsedPage > 1,
    },
  };
};

export const getProductById = async (id) => {
  ensureValidObjectId(id);

  const product = await Product.findById(id)
    .populate('supplier', SUPPLIER_PUBLIC_FIELDS)
    .lean();
  if (!product) {
    throw createHttpError(404, 'Product not found.');
  }
  return product;
};

export const createProduct = async (payload) => {
  const sanitized = sanitizeAndValidatePayload(payload, { isUpdate: false });
  await ensureSupplierExists(sanitized.supplier);

  try {
    const product = await Product.create(sanitized);
    await product.populate('supplier', SUPPLIER_PUBLIC_FIELDS);
    return product.toObject();
  } catch (error) {
    handleDuplicateSkuError(error, sanitized.sku);
  }
};

export const updateProduct = async (id, payload) => {
  ensureValidObjectId(id);

  const sanitized = sanitizeAndValidatePayload(payload, { isUpdate: true });
  await ensureSupplierExists(sanitized.supplier);

  try {
    const updated = await Product.findByIdAndUpdate(id, sanitized, {
      new: true,
      runValidators: true,
    })
      .populate('supplier', SUPPLIER_PUBLIC_FIELDS)
      .lean();

    if (!updated) {
      throw createHttpError(404, 'Product not found.');
    }

    return updated;
  } catch (error) {
    handleDuplicateSkuError(error, sanitized.sku);
  }
};

export const deleteProduct = async (id) => {
  ensureValidObjectId(id);

  const deleted = await Product.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw createHttpError(404, 'Product not found.');
  }

  return deleted;
};
