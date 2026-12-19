import mongoose from 'mongoose';
import RiskAlert, { ALERT_TYPES, ALERT_SEVERITIES } from '../models/RiskAlert.js';
import Product from '../models/Product.js';
import Supplier, { calculateReliabilityScore } from '../models/Supplier.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import { analyzeProductRisk } from './riskService.js';
import { buildRecommendationFromAnalysis } from './recommendationService.js';

const SUPPLIER_POPULATE_FIELDS =
  'supplierName supplierCode averageLeadTimeDays onTimeDeliveryRate qualityRating reliabilityScore';
const PRODUCT_POPULATE_FIELDS = 'productName sku category currentStock minimumStock';
const PO_POPULATE_FIELDS = 'orderNumber status expectedDeliveryDate quantity';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const ensureValidObjectId = (id, label = 'alert ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, `Invalid ${label}: "${id}".`);
  }
};

const formatDateShort = (dateValue) => {
  const date = new Date(dateValue);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : date.toISOString().slice(0, 10);
};

/**
 * Pure alert candidate builder using existing Risk Intelligence and
 * Reorder Recommendation services. Zero hardcoded or random alerts.
 */
export const buildCandidateAlerts = ({
  products = [],
  suppliers = [],
  purchaseOrders = [],
  now = new Date(),
} = {}) => {
  const candidates = new Map();

  for (const product of products) {
    const productId = String(product._id);
    const analysis = analyzeProductRisk(product);
    const recommendation = buildRecommendationFromAnalysis(analysis);
    const supplierId = product.supplier?._id || null;

    // A. LOW STOCK (currentStock < minimumStock)
    if (analysis.currentStock < analysis.minimumStock) {
      const severity = analysis.currentStock === 0 ? 'HIGH' : 'MEDIUM';
      const dedupeKey = `LOW_STOCK:${productId}`;
      candidates.set(dedupeKey, {
        dedupeKey,
        alertType: 'LOW_STOCK',
        severity,
        title: `Low Stock: ${analysis.productName} (${analysis.sku})`,
        message: `Product ${analysis.productName} (SKU: ${analysis.sku}) has ${analysis.currentStock} unit(s) in stock, below the minimum stock threshold of ${analysis.minimumStock}.`,
        relatedProduct: product._id,
        relatedSupplier: supplierId,
        relatedPurchaseOrder: null,
      });
    }

    // B. HIGH STOCKOUT RISK (from existing Risk Intelligence service)
    if (analysis.stockoutRisk === 'HIGH') {
      const dedupeKey = `HIGH_STOCKOUT_RISK:${productId}`;
      const coverageText =
        analysis.daysOfCoverage !== null
          ? `${analysis.daysOfCoverage} day(s)`
          : 'N/A (zero daily demand)';
      const leadTimeText =
        analysis.supplier?.averageLeadTimeDays !== null &&
        analysis.supplier?.averageLeadTimeDays !== undefined
          ? `${analysis.supplier.averageLeadTimeDays} day(s)`
          : 'unavailable (supplier/lead-time missing)';

      candidates.set(dedupeKey, {
        dedupeKey,
        alertType: 'HIGH_STOCKOUT_RISK',
        severity: 'HIGH',
        title: `High Stockout Risk: ${analysis.productName} (${analysis.sku})`,
        message: `Days of coverage: ${coverageText}. Supplier lead time: ${leadTimeText}. ${analysis.calculations.stockoutRisk.reason}`,
        relatedProduct: product._id,
        relatedSupplier: supplierId,
        relatedPurchaseOrder: null,
      });
    }

    // E. REORDER REQUIRED (from existing Reorder Recommendation service)
    if (recommendation.reorderRequired && recommendation.recommendedReorderQuantity > 0) {
      const dedupeKey = `REORDER_REQUIRED:${productId}`;
      const reorderReason = analysis.missingSupplier
        ? `${recommendation.calculations.reorderRecommendation.leadTimeDemand} lead-time demand + ${recommendation.safetyStock} safety stock exceeds current stock (${recommendation.currentStock}). Assign a supplier before creating a purchase order.`
        : `Target stock ${recommendation.calculations.reorderRecommendation.targetStockLevel} (lead-time demand ${recommendation.calculations.reorderRecommendation.leadTimeDemand} + safety stock ${recommendation.safetyStock}) exceeds current stock (${recommendation.currentStock}).`;

      candidates.set(dedupeKey, {
        dedupeKey,
        alertType: 'REORDER_REQUIRED',
        severity: recommendation.riskLevel,
        title: `Reorder Required: ${analysis.productName} (${recommendation.recommendedReorderQuantity} units)`,
        message: `Recommended reorder quantity: ${recommendation.recommendedReorderQuantity} unit(s) for ${analysis.productName} (${analysis.sku}). ${reorderReason}`,
        relatedProduct: product._id,
        relatedSupplier: supplierId,
        relatedPurchaseOrder: null,
      });
    }
  }

  // C. SUPPLIER RISK (reliabilityScore < 60)
  for (const supplier of suppliers) {
    const score = calculateReliabilityScore(
      supplier.onTimeDeliveryRate,
      supplier.qualityRating
    ).score;

    if (score < 60) {
      const dedupeKey = `SUPPLIER_RISK:${supplier._id}`;
      candidates.set(dedupeKey, {
        dedupeKey,
        alertType: 'SUPPLIER_RISK',
        severity: 'HIGH',
        title: `Supplier Risk: ${supplier.supplierName} (${supplier.supplierCode})`,
        message: `Supplier ${supplier.supplierName} (${supplier.supplierCode}) has a reliability score of ${score}/100, which is below the threshold of 60 (on-time delivery: ${supplier.onTimeDeliveryRate}%, quality rating: ${supplier.qualityRating}/5).`,
        relatedProduct: null,
        relatedSupplier: supplier._id,
        relatedPurchaseOrder: null,
      });
    }
  }

  // D. PURCHASE ORDER DELAY (not Delivered or Cancelled, expectedDeliveryDate < now)
  for (const order of purchaseOrders) {
    if (order.status === 'DELIVERED' || order.status === 'CANCELLED') {
      continue;
    }
    if (!order.expectedDeliveryDate) {
      continue;
    }
    const expectedDate = new Date(order.expectedDeliveryDate);
    if (Number.isNaN(expectedDate.getTime()) || expectedDate >= now) {
      continue;
    }

    const dedupeKey = `PURCHASE_ORDER_DELAY:${order._id}`;
    const supplierName = order.supplier?.supplierName || 'Unknown Supplier';
    const expectedDateText = formatDateShort(expectedDate);
    const productId = order.product?._id || order.product || null;
    const supplierId = order.supplier?._id || order.supplier || null;

    candidates.set(dedupeKey, {
      dedupeKey,
      alertType: 'PURCHASE_ORDER_DELAY',
      severity: 'HIGH',
      title: `Delayed Purchase Order: ${order.orderNumber}`,
      message: `Purchase order ${order.orderNumber} from ${supplierName} (status: ${order.status}) passed its expected delivery date of ${expectedDateText}.`,
      relatedProduct: productId,
      relatedSupplier: supplierId,
      relatedPurchaseOrder: order._id,
    });
  }

  return candidates;
};

/**
 * Evaluates actual MongoDB records and creates, updates, reactivates, or resolves
 * RiskAlert documents in a single bulkWrite without duplicating active alerts.
 */
export const evaluateAlerts = async () => {
  const now = new Date();

  const [products, suppliers, openPurchaseOrders, existingAlerts] = await Promise.all([
    Product.find({}).populate('supplier', SUPPLIER_POPULATE_FIELDS).lean(),
    Supplier.find({}).lean(),
    PurchaseOrder.find({
      status: { $nin: ['DELIVERED', 'CANCELLED'] },
      expectedDeliveryDate: { $ne: null },
    })
      .populate('product', PRODUCT_POPULATE_FIELDS)
      .populate('supplier', 'supplierName supplierCode')
      .lean(),
    RiskAlert.find({}).lean(),
  ]);

  const candidates = buildCandidateAlerts({
    products,
    suppliers,
    purchaseOrders: openPurchaseOrders,
    now,
  });

  const existingByKey = new Map(existingAlerts.map((a) => [a.dedupeKey, a]));
  const bulkOps = [];

  let createdCount = 0;
  let updatedCount = 0;
  let reactivatedCount = 0;
  let resolvedCount = 0;

  for (const [dedupeKey, candidate] of candidates.entries()) {
    const existing = existingByKey.get(dedupeKey);

    if (!existing) {
      createdCount += 1;
      bulkOps.push({
        updateOne: {
          filter: { dedupeKey },
          update: {
            $setOnInsert: {
              dedupeKey,
              isRead: false,
              isDismissed: false,
            },
            $set: {
              alertType: candidate.alertType,
              title: candidate.title,
              message: candidate.message,
              severity: candidate.severity,
              relatedProduct: candidate.relatedProduct,
              relatedSupplier: candidate.relatedSupplier,
              relatedPurchaseOrder: candidate.relatedPurchaseOrder,
              isActive: true,
              resolvedAt: null,
              lastEvaluatedAt: now,
            },
          },
          upsert: true,
        },
      });
    } else if (!existing.isActive) {
      // Condition returned after previously being resolved
      reactivatedCount += 1;
      bulkOps.push({
        updateOne: {
          filter: { _id: existing._id },
          update: {
            $set: {
              alertType: candidate.alertType,
              title: candidate.title,
              message: candidate.message,
              severity: candidate.severity,
              relatedProduct: candidate.relatedProduct,
              relatedSupplier: candidate.relatedSupplier,
              relatedPurchaseOrder: candidate.relatedPurchaseOrder,
              isActive: true,
              isRead: false,
              isDismissed: false,
              resolvedAt: null,
              lastEvaluatedAt: now,
            },
          },
        },
      });
    } else {
      // Existing active alert — refresh message/severity, preserve isRead & isDismissed
      const hasChanges =
        existing.title !== candidate.title ||
        existing.message !== candidate.message ||
        existing.severity !== candidate.severity ||
        String(existing.relatedProduct || '') !== String(candidate.relatedProduct || '') ||
        String(existing.relatedSupplier || '') !== String(candidate.relatedSupplier || '') ||
        String(existing.relatedPurchaseOrder || '') !==
          String(candidate.relatedPurchaseOrder || '');

      if (hasChanges) {
        updatedCount += 1;
        bulkOps.push({
          updateOne: {
            filter: { _id: existing._id },
            update: {
              $set: {
                title: candidate.title,
                message: candidate.message,
                severity: candidate.severity,
                relatedProduct: candidate.relatedProduct,
                relatedSupplier: candidate.relatedSupplier,
                relatedPurchaseOrder: candidate.relatedPurchaseOrder,
                lastEvaluatedAt: now,
              },
            },
          },
        });
      }
    }
  }

  // Resolve active alerts whose underlying condition is now fixed
  for (const existing of existingAlerts) {
    if (existing.isActive && !candidates.has(existing.dedupeKey)) {
      resolvedCount += 1;
      bulkOps.push({
        updateOne: {
          filter: { _id: existing._id },
          update: {
            $set: {
              isActive: false,
              resolvedAt: now,
              lastEvaluatedAt: now,
            },
          },
        },
      });
    }
  }

  if (bulkOps.length > 0) {
    await RiskAlert.bulkWrite(bulkOps, { ordered: false });
  }

  const totalActive = await RiskAlert.countDocuments({
    isActive: true,
    isDismissed: false,
  });

  return {
    evaluatedAt: now.toISOString(),
    createdCount,
    updatedCount,
    reactivatedCount,
    resolvedCount,
    totalActive,
  };
};

/**
 * Triggers alert evaluation asynchronously after product/supplier/PO mutations
 * without blocking or failing the primary API response.
 */
export const triggerAlertEvaluation = () => {
  evaluateAlerts().catch((error) => {
    console.error(`[ALERTS] Background evaluation failed: ${error.message}`);
  });
};

const populateAlertQuery = (query) =>
  query
    .populate('relatedProduct', PRODUCT_POPULATE_FIELDS)
    .populate('relatedSupplier', 'supplierName supplierCode reliabilityScore')
    .populate('relatedPurchaseOrder', PO_POPULATE_FIELDS);

export const listAlerts = async ({
  page = 1,
  limit = 10,
  severity = '',
  alertType = '',
  isRead = '',
  search = '',
  includeDismissed = 'false',
} = {}) => {
  const parsedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));

  const filter = { isActive: true };
  if (String(includeDismissed).toLowerCase() !== 'true') {
    filter.isDismissed = false;
  }

  if (typeof severity === 'string' && severity.trim()) {
    const normalized = severity.trim().toUpperCase();
    if (!ALERT_SEVERITIES.includes(normalized)) {
      throw createHttpError(
        400,
        `Invalid severity "${severity}". Allowed values: ${ALERT_SEVERITIES.join(', ')}.`
      );
    }
    filter.severity = normalized;
  }

  if (typeof alertType === 'string' && alertType.trim()) {
    const normalized = alertType.trim().toUpperCase();
    if (!ALERT_TYPES.includes(normalized)) {
      throw createHttpError(
        400,
        `Invalid alertType "${alertType}". Allowed values: ${ALERT_TYPES.join(', ')}.`
      );
    }
    filter.alertType = normalized;
  }

  if (isRead !== undefined && isRead !== null && String(isRead).trim() !== '') {
    const normalized = String(isRead).trim().toLowerCase();
    if (normalized === 'true') filter.isRead = true;
    else if (normalized === 'false') filter.isRead = false;
    else {
      throw createHttpError(400, 'Invalid isRead filter. Use "true" or "false".');
    }
  }

  if (typeof search === 'string' && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { message: regex }];
  }

  const skip = (parsedPage - 1) * parsedLimit;

  const [alerts, total, unreadCount] = await Promise.all([
    populateAlertQuery(
      RiskAlert.find(filter)
        .sort({ isRead: 1, createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(parsedLimit)
    ).lean(),
    RiskAlert.countDocuments(filter),
    RiskAlert.countDocuments({ isActive: true, isDismissed: false, isRead: false }),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / parsedLimit);

  return {
    alerts,
    unreadCount,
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

export const getAlertById = async (id) => {
  ensureValidObjectId(id);

  const alert = await populateAlertQuery(RiskAlert.findById(id)).lean();
  if (!alert) {
    throw createHttpError(404, 'Alert not found.');
  }
  return alert;
};

export const getAlertSummary = async () => {
  const activeFilter = { isActive: true, isDismissed: false };

  const [
    totalActiveAlerts,
    highSeverityCount,
    mediumSeverityCount,
    lowSeverityCount,
    unreadCount,
    resolvedCount,
    dismissedCount,
    byTypeRows,
  ] = await Promise.all([
    RiskAlert.countDocuments(activeFilter),
    RiskAlert.countDocuments({ ...activeFilter, severity: 'HIGH' }),
    RiskAlert.countDocuments({ ...activeFilter, severity: 'MEDIUM' }),
    RiskAlert.countDocuments({ ...activeFilter, severity: 'LOW' }),
    RiskAlert.countDocuments({ ...activeFilter, isRead: false }),
    RiskAlert.countDocuments({ isActive: false }),
    RiskAlert.countDocuments({ isActive: true, isDismissed: true }),
    RiskAlert.aggregate([
      { $match: activeFilter },
      { $group: { _id: '$alertType', count: { $sum: 1 } } },
    ]),
  ]);

  const byType = {};
  for (const type of ALERT_TYPES) {
    byType[type] = 0;
  }
  for (const row of byTypeRows) {
    byType[row._id] = row.count;
  }

  return {
    totalActiveAlerts,
    highSeverityCount,
    mediumSeverityCount,
    lowSeverityCount,
    unreadCount,
    resolvedCount,
    dismissedCount,
    byType,
  };
};

export const markAlertAsRead = async (id) => {
  ensureValidObjectId(id);

  const updated = await populateAlertQuery(
    RiskAlert.findByIdAndUpdate(id, { $set: { isRead: true } }, { new: true })
  ).lean();

  if (!updated) {
    throw createHttpError(404, 'Alert not found.');
  }
  return updated;
};

export const dismissAlert = async (id) => {
  ensureValidObjectId(id);

  const updated = await populateAlertQuery(
    RiskAlert.findByIdAndUpdate(
      id,
      { $set: { isDismissed: true, isRead: true } },
      { new: true }
    )
  ).lean();

  if (!updated) {
    throw createHttpError(404, 'Alert not found.');
  }
  return updated;
};

export const markAllAlertsAsRead = async () => {
  const result = await RiskAlert.updateMany(
    { isActive: true, isDismissed: false, isRead: false },
    { $set: { isRead: true } }
  );

  return {
    modifiedCount: result.modifiedCount ?? 0,
  };
};
