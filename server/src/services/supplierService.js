import mongoose from 'mongoose';
import Supplier, { EMAIL_REGEX, calculateReliabilityScore } from '../models/Supplier.js';
import Product from '../models/Product.js';

const ALLOWED_SORT_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'supplierName',
  'supplierCode',
  'category',
  'averageLeadTimeDays',
  'onTimeDeliveryRate',
  'qualityRating',
  'reliabilityScore',
]);

const createHttpError = (statusCode, message, errors = undefined) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (errors) {
    error.errors = errors;
  }
  return error;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureValidObjectId = (id, label = 'supplier ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, `Invalid ${label}: "${id}".`);
  }
};

const getReliabilityTier = (score) => {
  if (score >= 85) return 'High';
  if (score >= 65) return 'Moderate';
  return 'Low';
};

const enrichSupplier = (supplierDoc, productCount = 0) => {
  const breakdown = calculateReliabilityScore(
    supplierDoc.onTimeDeliveryRate,
    supplierDoc.qualityRating
  );

  return {
    ...supplierDoc,
    reliabilityScore: breakdown.score,
    reliabilityTier: getReliabilityTier(breakdown.score),
    reliabilityBreakdown: {
      formula: '(onTimeDeliveryRate * 0.7) + ((qualityRating / 5) * 100 * 0.3)',
      deliveryWeight: 0.7,
      qualityWeight: 0.3,
      deliveryContribution: breakdown.deliveryComponent,
      qualityContribution: breakdown.qualityComponent,
    },
    productCount,
  };
};

const parseBoundedNumber = (value, label, { min = 0, max = undefined } = {}) => {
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
  if (num < min) {
    return {
      valid: false,
      message:
        max !== undefined
          ? `${label} must be between ${min} and ${max}.`
          : `${label} cannot be negative.`,
    };
  }
  if (max !== undefined && num > max) {
    return { valid: false, message: `${label} must be between ${min} and ${max}.` };
  }
  return { valid: true, value: num };
};

const sanitizeAndValidatePayload = (body = {}, { isUpdate = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Request body must be a valid JSON object.');
  }

  const sanitized = {};
  const errors = {};

  // Required strings
  const requiredStrings = [
    { key: 'supplierName', label: 'Supplier name', max: 150 },
    { key: 'supplierCode', label: 'Supplier code', max: 64, uppercase: true },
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
          if (field.uppercase) cleaned = cleaned.toUpperCase();
          sanitized[field.key] = cleaned;
        }
      }
    }
  }

  // Optional strings
  const optionalStrings = [
    { key: 'contactPerson', label: 'Contact person', max: 120 },
    { key: 'phone', label: 'Phone number', max: 40 },
    { key: 'address', label: 'Address', max: 500 },
    { key: 'category', label: 'Category', max: 80 },
  ];

  for (const field of optionalStrings) {
    if (Object.prototype.hasOwnProperty.call(body, field.key)) {
      const raw = body[field.key];
      if (raw === null || raw === undefined) {
        sanitized[field.key] = '';
      } else if (typeof raw !== 'string') {
        errors[field.key] = `${field.label} must be a string.`;
      } else if (raw.trim().length > field.max) {
        errors[field.key] = `${field.label} cannot exceed ${field.max} characters.`;
      } else {
        sanitized[field.key] = raw.trim();
      }
    }
  }

  // Optional email with format validation
  if (Object.prototype.hasOwnProperty.call(body, 'email')) {
    const raw = body.email;
    if (raw === null || raw === undefined) {
      sanitized.email = '';
    } else if (typeof raw !== 'string') {
      errors.email = 'Email must be a string.';
    } else {
      const cleaned = raw.trim().toLowerCase();
      if (!cleaned) {
        sanitized.email = '';
      } else if (cleaned.length > 254) {
        errors.email = 'Email cannot exceed 254 characters.';
      } else if (!EMAIL_REGEX.test(cleaned)) {
        errors.email = 'Please provide a valid email address.';
      } else {
        sanitized.email = cleaned;
      }
    }
  }

  // Bounded numeric fields
  const numericFields = [
    { key: 'averageLeadTimeDays', label: 'Average lead time (days)', min: 0 },
    { key: 'onTimeDeliveryRate', label: 'On-time delivery rate', min: 0, max: 100 },
    { key: 'qualityRating', label: 'Quality rating', min: 0, max: 5 },
  ];

  for (const field of numericFields) {
    const provided = Object.prototype.hasOwnProperty.call(body, field.key);
    if (provided) {
      const parsed = parseBoundedNumber(body[field.key], field.label, {
        min: field.min,
        max: field.max,
      });
      if (!parsed.valid) {
        errors[field.key] = parsed.message;
      } else {
        sanitized[field.key] = parsed.value;
      }
    } else if (!isUpdate) {
      sanitized[field.key] = 0;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createHttpError(400, 'Validation failed.', errors);
  }

  if (isUpdate && Object.keys(sanitized).length === 0) {
    throw createHttpError(400, 'At least one valid supplier field must be provided for update.');
  }

  return sanitized;
};

const handleDuplicateCodeError = (error, supplierCode) => {
  if (error?.code === 11000) {
    const existingCode = supplierCode || error?.keyValue?.supplierCode || '';
    const message = existingCode
      ? `A supplier with code "${existingCode}" already exists.`
      : 'A supplier with that supplier code already exists.';
    throw createHttpError(409, message, { supplierCode: message });
  }
  throw error;
};

export const listSuppliers = async ({
  page = 1,
  limit = 10,
  search = '',
  category = '',
  reliabilityTier = '',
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

  if (typeof reliabilityTier === 'string' && reliabilityTier.trim()) {
    const tier = reliabilityTier.trim().toLowerCase();
    if (tier === 'high') {
      filter.reliabilityScore = { $gte: 85 };
    } else if (tier === 'moderate') {
      filter.reliabilityScore = { $gte: 65, $lt: 85 };
    } else if (tier === 'low') {
      filter.reliabilityScore = { $lt: 65 };
    }
  }

  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { supplierName: regex },
      { supplierCode: regex },
      { contactPerson: regex },
      { email: regex },
      { category: regex },
    ];
  }

  const skip = (parsedPage - 1) * parsedLimit;

  const [suppliers, total, categories] = await Promise.all([
    Supplier.find(filter)
      .sort({ [safeSortBy]: safeSortOrder, _id: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Supplier.countDocuments(filter),
    Supplier.distinct('category'),
  ]);

  // Compute linked product counts in a single aggregation query
  const supplierIds = suppliers.map((s) => s._id);
  const countMap = new Map();
  if (supplierIds.length > 0) {
    const counts = await Product.aggregate([
      { $match: { supplier: { $in: supplierIds } } },
      { $group: { _id: '$supplier', count: { $sum: 1 } } },
    ]);
    for (const entry of counts) {
      countMap.set(String(entry._id), entry.count);
    }
  }

  const enriched = suppliers.map((doc) =>
    enrichSupplier(doc, countMap.get(String(doc._id)) || 0)
  );

  const totalPages = total === 0 ? 1 : Math.ceil(total / parsedLimit);

  return {
    suppliers: enriched,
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

export const getSupplierById = async (id) => {
  ensureValidObjectId(id);

  const [supplier, associatedProducts] = await Promise.all([
    Supplier.findById(id).lean(),
    Product.find({ supplier: id })
      .select('productName sku category currentStock')
      .sort({ productName: 1 })
      .lean(),
  ]);

  if (!supplier) {
    throw createHttpError(404, 'Supplier not found.');
  }

  return {
    ...enrichSupplier(supplier, associatedProducts.length),
    associatedProducts,
  };
};

export const createSupplier = async (payload) => {
  const sanitized = sanitizeAndValidatePayload(payload, { isUpdate: false });
  sanitized.reliabilityScore = calculateReliabilityScore(
    sanitized.onTimeDeliveryRate,
    sanitized.qualityRating
  ).score;

  try {
    const supplier = await Supplier.create(sanitized);
    return enrichSupplier(supplier.toObject(), 0);
  } catch (error) {
    handleDuplicateCodeError(error, sanitized.supplierCode);
  }
};

export const updateSupplier = async (id, payload) => {
  ensureValidObjectId(id);

  const existing = await Supplier.findById(id).lean();
  if (!existing) {
    throw createHttpError(404, 'Supplier not found.');
  }

  const sanitized = sanitizeAndValidatePayload(payload, { isUpdate: true });

  const nextDeliveryRate = Object.prototype.hasOwnProperty.call(
    sanitized,
    'onTimeDeliveryRate'
  )
    ? sanitized.onTimeDeliveryRate
    : existing.onTimeDeliveryRate;

  const nextQualityRating = Object.prototype.hasOwnProperty.call(
    sanitized,
    'qualityRating'
  )
    ? sanitized.qualityRating
    : existing.qualityRating;

  sanitized.reliabilityScore = calculateReliabilityScore(
    nextDeliveryRate,
    nextQualityRating
  ).score;

  try {
    const [updated, productCount] = await Promise.all([
      Supplier.findByIdAndUpdate(id, sanitized, {
        new: true,
        runValidators: true,
      }).lean(),
      Product.countDocuments({ supplier: id }),
    ]);

    if (!updated) {
      throw createHttpError(404, 'Supplier not found.');
    }

    return enrichSupplier(updated, productCount);
  } catch (error) {
    handleDuplicateCodeError(error, sanitized.supplierCode);
  }
};

export const deleteSupplier = async (id) => {
  ensureValidObjectId(id);

  const supplier = await Supplier.findById(id).lean();
  if (!supplier) {
    throw createHttpError(404, 'Supplier not found.');
  }

  // Prevent deletion while products still reference this supplier (avoids broken references)
  const linkedCount = await Product.countDocuments({ supplier: id });
  if (linkedCount > 0) {
    throw createHttpError(
      409,
      `Cannot delete supplier "${supplier.supplierName}" (${supplier.supplierCode}) because ${linkedCount} product(s) are assigned to it. Reassign or unlink those products before deleting.`,
      {
        supplier: `${linkedCount} product(s) currently reference this supplier.`,
      }
    );
  }

  await Supplier.findByIdAndDelete(id);
  return enrichSupplier(supplier, 0);
};
