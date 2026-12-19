import mongoose from 'mongoose';
import Product from '../models/Product.js';
import { analyzeProductRisk } from './riskService.js';

const SUPPLIER_POPULATE_FIELDS =
  'supplierName supplierCode averageLeadTimeDays onTimeDeliveryRate qualityRating reliabilityScore';

const VALID_RISK_LEVELS = new Set(['HIGH', 'MEDIUM', 'LOW']);

const RISK_SEVERITY = Object.freeze({
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
});

const ALLOWED_SORT_FIELDS = new Set([
  'riskLevel',
  'recommendedReorderQuantity',
  'daysOfCoverage',
  'currentStock',
  'productName',
  'sku',
]);

const roundTo = (value, decimals = 2) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Shapes a Risk Intelligence analysis into a Reorder Recommendation record.
 * Reuses analyzeProductRisk() directly — zero duplicate or conflicting formulas.
 */
export const buildRecommendationFromAnalysis = (analysis) => {
  const canCreatePurchaseOrder = Boolean(
    analysis.reorderRequired && !analysis.missingSupplier
  );

  let blockedReason = null;
  if (!analysis.reorderRequired) {
    if (analysis.averageDailyDemand === 0) {
      blockedReason =
        'Average daily demand is 0 and current stock meets or exceeds minimum stock. No purchase order is justified.';
    } else {
      blockedReason =
        'Current stock is sufficient to cover lead-time demand and safety stock. No replenishment is required.';
    }
  } else if (analysis.missingSupplier) {
    blockedReason =
      'A supplier must be assigned to this product in Inventory before creating a purchase order.';
  }

  const replenishmentTriggers = [];
  if (analysis.currentStock < analysis.minimumStock) {
    replenishmentTriggers.push('BELOW_MINIMUM_STOCK');
  }
  if (
    analysis.daysOfCoverage !== null &&
    analysis.supplier?.averageLeadTimeDays !== null &&
    analysis.supplier?.averageLeadTimeDays !== undefined &&
    analysis.daysOfCoverage <= analysis.supplier.averageLeadTimeDays
  ) {
    replenishmentTriggers.push('BELOW_LEAD_TIME_COVERAGE');
  }
  if (analysis.reorderRequired && replenishmentTriggers.length === 0) {
    replenishmentTriggers.push('BELOW_TARGET_STOCK');
  }

  return {
    productId: analysis.productId,
    productName: analysis.productName,
    sku: analysis.sku,
    category: analysis.category,
    currentStock: analysis.currentStock,
    minimumStock: analysis.minimumStock,
    safetyStock: analysis.safetyStock,
    averageDailyDemand: analysis.averageDailyDemand,
    unitPrice: analysis.unitPrice,
    daysOfCoverage: analysis.daysOfCoverage,
    daysOfCoverageStatus: analysis.daysOfCoverageStatus,
    supplier: analysis.supplier,
    missingSupplier: analysis.missingSupplier,
    missingLeadTime: analysis.missingLeadTime,
    stockoutRisk: analysis.stockoutRisk,
    supplierRisk: analysis.supplierRisk,
    riskLevel: analysis.riskLevel,
    riskDrivers: analysis.riskDrivers,
    recommendedReorderQuantity: analysis.recommendedReorderQuantity,
    reorderRequired: analysis.reorderRequired,
    estimatedReorderCost: analysis.estimatedReorderCost,
    replenishmentTriggers,
    canCreatePurchaseOrder,
    blockedReason,
    explanation: analysis.reasons.join(' '),
    calculations: analysis.calculations,
    warnings: analysis.warnings,
  };
};

const summarizeRecommendations = (allRecommendations = []) => {
  const summary = {
    totalProductsRequiringReorder: allRecommendations.length,
    highRiskCount: 0,
    mediumRiskCount: 0,
    lowRiskCount: 0,
    totalRecommendedUnits: 0,
    totalEstimatedReorderValue: 0,
    missingSupplierCount: 0,
  };

  for (const item of allRecommendations) {
    if (item.riskLevel === 'HIGH') summary.highRiskCount += 1;
    else if (item.riskLevel === 'MEDIUM') summary.mediumRiskCount += 1;
    else summary.lowRiskCount += 1;

    summary.totalRecommendedUnits += item.recommendedReorderQuantity;
    summary.totalEstimatedReorderValue += item.estimatedReorderCost;
    if (item.missingSupplier) summary.missingSupplierCount += 1;
  }

  summary.totalEstimatedReorderValue = roundTo(summary.totalEstimatedReorderValue, 2);
  return summary;
};

const compareRecommendations = (a, b, sortBy, sortOrder) => {
  const dir = sortOrder === 'asc' ? 1 : -1;

  if (sortBy === 'riskLevel') {
    const diff = (RISK_SEVERITY[a.riskLevel] || 0) - (RISK_SEVERITY[b.riskLevel] || 0);
    if (diff !== 0) return diff * dir;
    return b.recommendedReorderQuantity - a.recommendedReorderQuantity;
  }

  if (sortBy === 'daysOfCoverage') {
    // Always push null coverage (zero demand) to the end regardless of direction
    if (a.daysOfCoverage === null && b.daysOfCoverage === null) return 0;
    if (a.daysOfCoverage === null) return 1;
    if (b.daysOfCoverage === null) return -1;
    return (a.daysOfCoverage - b.daysOfCoverage) * dir;
  }

  if (sortBy === 'productName' || sortBy === 'sku') {
    return a[sortBy].localeCompare(b[sortBy]) * dir;
  }

  return ((a[sortBy] ?? 0) - (b[sortBy] ?? 0)) * dir;
};

export const listRecommendations = async ({
  page = 1,
  limit = 10,
  search = '',
  riskLevel = '',
  sortBy = 'riskLevel',
  sortOrder = 'desc',
} = {}) => {
  const normalizedRiskLevel =
    typeof riskLevel === 'string' ? riskLevel.trim().toUpperCase() : '';

  if (normalizedRiskLevel && !VALID_RISK_LEVELS.has(normalizedRiskLevel)) {
    throw createHttpError(
      400,
      `Invalid riskLevel filter "${riskLevel}". Allowed values: HIGH, MEDIUM, LOW.`
    );
  }

  const parsedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 10));
  const safeSortBy = ALLOWED_SORT_FIELDS.has(sortBy) ? sortBy : 'riskLevel';
  const safeSortOrder = sortOrder === 'asc' ? 'asc' : 'desc';

  const products = await Product.find({})
    .populate('supplier', SUPPLIER_POPULATE_FIELDS)
    .sort({ createdAt: -1 })
    .lean();

  // Compute dynamically; include ONLY products requiring replenishment (qty > 0)
  const allRequiringReplenishment = products
    .map((product) => buildRecommendationFromAnalysis(analyzeProductRisk(product)))
    .filter((rec) => rec.reorderRequired && rec.recommendedReorderQuantity > 0);

  const summary = summarizeRecommendations(allRequiringReplenishment);

  let filtered = allRequiringReplenishment;

  if (normalizedRiskLevel) {
    filtered = filtered.filter((item) => item.riskLevel === normalizedRiskLevel);
  }

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.productName.toLowerCase().includes(term) ||
        item.sku.toLowerCase().includes(term)
    );
  }

  filtered = [...filtered].sort((a, b) =>
    compareRecommendations(a, b, safeSortBy, safeSortOrder)
  );

  const total = filtered.length;
  const totalPages = total === 0 ? 1 : Math.ceil(total / parsedLimit);
  const start = (parsedPage - 1) * parsedLimit;
  const paginated = filtered.slice(start, start + parsedLimit);

  return {
    recommendations: paginated,
    summary,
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

export const getRecommendationByProductId = async (productId) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw createHttpError(400, `Invalid product ID: "${productId}".`);
  }

  const product = await Product.findById(productId)
    .populate('supplier', SUPPLIER_POPULATE_FIELDS)
    .lean();

  if (!product) {
    throw createHttpError(404, 'Product not found.');
  }

  return buildRecommendationFromAnalysis(analyzeProductRisk(product));
};
