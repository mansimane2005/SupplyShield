import crypto from 'node:crypto';
import mongoose from 'mongoose';
import PurchaseOrder, { PO_STATUSES, PO_SOURCES } from '../models/PurchaseOrder.js';
import Product from '../models/Product.js';
import Supplier from '../models/Supplier.js';

const PRODUCT_POPULATE_FIELDS = 'productName sku category currentStock minimumStock unitPrice supplier';
const SUPPLIER_POPULATE_FIELDS = 'supplierName supplierCode averageLeadTimeDays reliabilityScore email phone';

const roundTo = (value, decimals = 2) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

const createHttpError = (statusCode, message, errors = undefined) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (errors) error.errors = errors;
  return error;
};

const ensureValidObjectId = (id, label) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, `Invalid ${label}: "${id}".`);
  }
};

const generateOrderNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PO-${datePart}-${randomPart}`;
};

const parseWholePositiveQuantity = (value) => {
  if (
    value === '' ||
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && !value.trim())
  ) {
    return { valid: false, message: 'Order quantity must be a whole number of at least 1.' };
  }
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
    return { valid: false, message: 'Order quantity must be a whole number of at least 1.' };
  }
  return { valid: true, value: num };
};

export const listPurchaseOrders = async ({
  page = 1,
  limit = 10,
  status = '',
  search = '',
} = {}) => {
  const parsedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));

  const filter = {};
  if (typeof status === 'string' && status.trim()) {
    const normalized = status.trim().toUpperCase();
    if (!PO_STATUSES.includes(normalized)) {
      throw createHttpError(
        400,
        `Invalid status filter "${status}". Allowed values: ${PO_STATUSES.join(', ')}.`
      );
    }
    filter.status = normalized;
  }

  let orders = await PurchaseOrder.find(filter)
    .populate('product', PRODUCT_POPULATE_FIELDS)
    .populate('supplier', SUPPLIER_POPULATE_FIELDS)
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim().toLowerCase();
    orders = orders.filter(
      (order) =>
        order.orderNumber.toLowerCase().includes(term) ||
        order.product?.productName?.toLowerCase().includes(term) ||
        order.product?.sku?.toLowerCase().includes(term) ||
        order.supplier?.supplierName?.toLowerCase().includes(term) ||
        order.supplier?.supplierCode?.toLowerCase().includes(term)
    );
  }

  const total = orders.length;
  const totalPages = total === 0 ? 1 : Math.ceil(total / parsedLimit);
  const start = (parsedPage - 1) * parsedLimit;
  const paginated = orders.slice(start, start + parsedLimit);

  return {
    orders: paginated,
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

export const getPurchaseOrderById = async (id) => {
  ensureValidObjectId(id, 'purchase order ID');

  const order = await PurchaseOrder.findById(id)
    .populate('product', PRODUCT_POPULATE_FIELDS)
    .populate('supplier', SUPPLIER_POPULATE_FIELDS)
    .lean();

  if (!order) {
    throw createHttpError(404, 'Purchase order not found.');
  }

  return order;
};

/**
 * Creates a purchase order using authoritative unitPrice from MongoDB.
 * IMPORTANT: Does NOT deduct or modify Product.currentStock upon creation.
 */
export const createPurchaseOrder = async (payload = {}) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(400, 'Request body must be a valid JSON object.');
  }

  const errors = {};

  const productId = typeof payload.product === 'string' ? payload.product.trim() : '';
  const supplierId = typeof payload.supplier === 'string' ? payload.supplier.trim() : '';

  if (!productId) {
    errors.product = 'Product is required.';
  } else if (!mongoose.Types.ObjectId.isValid(productId)) {
    errors.product = `Invalid product ID: "${productId}".`;
  }

  if (!supplierId) {
    errors.supplier = 'A valid supplier must be assigned before creating a purchase order.';
  } else if (!mongoose.Types.ObjectId.isValid(supplierId)) {
    errors.supplier = `Invalid supplier ID: "${supplierId}".`;
  }

  const qtyCheck = parseWholePositiveQuantity(payload.quantity);
  if (!qtyCheck.valid) {
    errors.quantity = qtyCheck.message;
  }

  let notes = '';
  if (payload.notes !== undefined && payload.notes !== null) {
    if (typeof payload.notes !== 'string') {
      errors.notes = 'Notes must be a string.';
    } else if (payload.notes.trim().length > 500) {
      errors.notes = 'Notes cannot exceed 500 characters.';
    } else {
      notes = payload.notes.trim();
    }
  }

  let source = 'MANUAL';
  if (payload.source !== undefined && payload.source !== null && String(payload.source).trim()) {
    const normalizedSource = String(payload.source).trim().toUpperCase();
    if (!PO_SOURCES.includes(normalizedSource)) {
      errors.source = `Source must be one of: ${PO_SOURCES.join(', ')}.`;
    } else {
      source = normalizedSource;
    }
  }

  let expectedDeliveryDate = null;
  if (
    payload.expectedDeliveryDate !== undefined &&
    payload.expectedDeliveryDate !== null &&
    String(payload.expectedDeliveryDate).trim()
  ) {
    const parsedDate = new Date(payload.expectedDeliveryDate);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.expectedDeliveryDate = 'Expected delivery date must be a valid date.';
    } else {
      expectedDeliveryDate = parsedDate;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createHttpError(400, 'Validation failed.', errors);
  }

  const [product, supplier] = await Promise.all([
    Product.findById(productId).lean(),
    Supplier.findById(supplierId).lean(),
  ]);

  if (!product) {
    throw createHttpError(404, 'Product not found.');
  }

  if (!supplier) {
    throw createHttpError(404, 'Supplier not found.');
  }

  // Default expectedDeliveryDate using supplier lead time if not explicitly provided
  if (
    !expectedDeliveryDate &&
    typeof supplier.averageLeadTimeDays === 'number' &&
    supplier.averageLeadTimeDays > 0
  ) {
    expectedDeliveryDate = new Date(
      Date.now() + supplier.averageLeadTimeDays * 24 * 60 * 60 * 1000
    );
  }

  // Always compute totals from the live authoritative unitPrice stored in MongoDB
  const unitPrice = roundTo(Number(product.unitPrice) || 0, 2);
  const subtotal = roundTo(qtyCheck.value * unitPrice, 2);
  const totalAmount = subtotal;

  const created = await PurchaseOrder.create({
    orderNumber: generateOrderNumber(),
    product: product._id,
    supplier: supplier._id,
    quantity: qtyCheck.value,
    unitPrice,
    subtotal,
    totalAmount,
    status: 'PENDING',
    source,
    notes,
    stockApplied: false,
    expectedDeliveryDate,
    deliveredAt: null,
  });

  await created.populate([
    { path: 'product', select: PRODUCT_POPULATE_FIELDS },
    { path: 'supplier', select: SUPPLIER_POPULATE_FIELDS },
  ]);

  return created.toObject();
};

/**
 * Updates purchase order status.
 * Inventory replenishment is applied ONLY once when transitioning to DELIVERED,
 * guarded atomically by { stockApplied: false }.
 */
export const updatePurchaseOrderStatus = async (id, payload = {}) => {
  ensureValidObjectId(id, 'purchase order ID');

  const nextStatus =
    typeof payload?.status === 'string' ? payload.status.trim().toUpperCase() : '';

  if (!PO_STATUSES.includes(nextStatus)) {
    throw createHttpError(
      400,
      `Invalid status "${payload?.status}". Allowed values: ${PO_STATUSES.join(', ')}.`
    );
  }

  const existing = await PurchaseOrder.findById(id).lean();
  if (!existing) {
    throw createHttpError(404, 'Purchase order not found.');
  }

  if (existing.status === 'DELIVERED') {
    throw createHttpError(
      409,
      'This purchase order has already been delivered and stock has already been updated.'
    );
  }

  if (existing.status === 'CANCELLED') {
    throw createHttpError(
      409,
      'A cancelled purchase order cannot be modified.'
    );
  }

  if (nextStatus === 'DELIVERED') {
    // Atomic idempotency guard ensures stock can never be applied twice
    const updatedOrder = await PurchaseOrder.findOneAndUpdate(
      {
        _id: id,
        stockApplied: false,
        status: { $nin: ['DELIVERED', 'CANCELLED'] },
      },
      {
        $set: {
          status: 'DELIVERED',
          stockApplied: true,
          deliveredAt: new Date(),
        },
      },
      { new: true }
    )
      .populate('product', PRODUCT_POPULATE_FIELDS)
      .populate('supplier', SUPPLIER_POPULATE_FIELDS)
      .lean();

    if (!updatedOrder) {
      throw createHttpError(
        409,
        'Purchase order was already delivered or cancelled by another request.'
      );
    }

    // Increment product stock upon delivery confirmation (never deduct)
    await Product.findByIdAndUpdate(updatedOrder.product._id, {
      $inc: { currentStock: updatedOrder.quantity },
    });

    const refreshedProduct = await Product.findById(updatedOrder.product._id)
      .select(PRODUCT_POPULATE_FIELDS)
      .lean();

    return {
      ...updatedOrder,
      product: refreshedProduct || updatedOrder.product,
    };
  }

  const updated = await PurchaseOrder.findByIdAndUpdate(
    id,
    { $set: { status: nextStatus } },
    { new: true, runValidators: true }
  )
    .populate('product', PRODUCT_POPULATE_FIELDS)
    .populate('supplier', SUPPLIER_POPULATE_FIELDS)
    .lean();

  return updated;
};
