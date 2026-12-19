import mongoose from 'mongoose';
import Product from '../models/Product.js';
import { calculateReliabilityScore } from '../models/Supplier.js';

const SUPPLIER_POPULATE_FIELDS =
  'supplierName supplierCode averageLeadTimeDays onTimeDeliveryRate qualityRating reliabilityScore';

const VALID_RISK_LEVELS = new Set(['HIGH', 'MEDIUM', 'LOW']);

const RISK_SEVERITY = Object.freeze({
  UNKNOWN: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
});

const MEDIUM_BUFFER_DAYS = 3;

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

const toNonNegativeNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 0;
};

/**
 * Pure, deterministic risk analysis for a single product (with optional populated supplier).
 * Uses zero randomness and guards safely against zero demand and missing supplier/lead time.
 */
export const analyzeProductRisk = (product) => {
  const currentStock = toNonNegativeNumber(product.currentStock);
  const minimumStock = toNonNegativeNumber(product.minimumStock);
  const safetyStock = minimumStock; // No separate safety-stock field on Product model
  const averageDailyDemand = toNonNegativeNumber(product.averageDailyDemand);
  const unitPrice = toNonNegativeNumber(product.unitPrice);

  const supplierObj =
    product.supplier && typeof product.supplier === 'object' && product.supplier._id
      ? product.supplier
      : null;

  const hasSupplier = Boolean(supplierObj);
  const rawLeadTime = supplierObj?.averageLeadTimeDays;
  const hasLeadTime =
    hasSupplier &&
    rawLeadTime !== null &&
    rawLeadTime !== undefined &&
    Number.isFinite(Number(rawLeadTime)) &&
    Number(rawLeadTime) >= 0;
  const averageLeadTimeDays = hasLeadTime ? Number(rawLeadTime) : null;

  const warnings = [];
  const reasons = [];

  if (!hasSupplier) {
    warnings.push(
      'Supplier information is missing. Assign a supplier to enable lead-time stockout comparison and supplier reliability scoring.'
    );
  } else if (!hasLeadTime) {
    warnings.push(
      'Supplier lead-time data is missing. Stockout risk fell back to the minimum stock threshold.'
    );
  }

  // A. Days of Inventory Coverage (safe zero-demand handling)
  let daysOfCoverage = null;
  let daysOfCoverageStatus = 'calculated';

  if (averageDailyDemand > 0) {
    daysOfCoverage = roundTo(currentStock / averageDailyDemand, 2);
  } else {
    daysOfCoverage = null;
    daysOfCoverageStatus =
      currentStock > 0 ? 'no_demand_stock_available' : 'no_demand_out_of_stock';
    warnings.push(
      'Average daily demand is 0. Days of inventory coverage cannot be calculated (division by zero avoided).'
    );
  }

  // B. Stockout Risk
  let stockoutRisk = 'LOW';
  let stockoutReason = '';

  if (currentStock === 0) {
    stockoutRisk = 'HIGH';
    stockoutReason = 'Current stock is 0 units (immediate stockout condition).';
  } else if (averageDailyDemand > 0 && hasLeadTime) {
    if (daysOfCoverage <= averageLeadTimeDays) {
      stockoutRisk = 'HIGH';
      stockoutReason = `Days of coverage (${daysOfCoverage}d) is less than or equal to supplier lead time (${averageLeadTimeDays}d).`;
    } else if (daysOfCoverage <= averageLeadTimeDays + MEDIUM_BUFFER_DAYS) {
      stockoutRisk = 'MEDIUM';
      stockoutReason = `Days of coverage (${daysOfCoverage}d) is within ${MEDIUM_BUFFER_DAYS} days above supplier lead time (${averageLeadTimeDays}d; threshold ${roundTo(averageLeadTimeDays + MEDIUM_BUFFER_DAYS, 2)}d).`;
    } else {
      stockoutRisk = 'LOW';
      stockoutReason = `Days of coverage (${daysOfCoverage}d) exceeds supplier lead time plus ${MEDIUM_BUFFER_DAYS}-day buffer (${roundTo(averageLeadTimeDays + MEDIUM_BUFFER_DAYS, 2)}d).`;
    }
  } else {
    // Fallback when supplier lead time or daily demand is unavailable
    const contextLabel = !hasLeadTime
      ? 'supplier lead-time data is missing'
      : 'average daily demand is 0';

    if (currentStock < minimumStock) {
      stockoutRisk = 'HIGH';
      stockoutReason = `Cannot compare days of coverage because ${contextLabel}. Current stock (${currentStock}) is below minimum stock (${minimumStock}).`;
    } else if (currentStock === minimumStock && minimumStock > 0) {
      stockoutRisk = 'MEDIUM';
      stockoutReason = `Cannot compare days of coverage because ${contextLabel}. Current stock (${currentStock}) is right at minimum stock (${minimumStock}).`;
    } else {
      stockoutRisk = 'LOW';
      stockoutReason = `Cannot compare days of coverage because ${contextLabel}. Current stock (${currentStock}) is above minimum stock (${minimumStock}).`;
    }
  }

  reasons.push(stockoutReason);

  // C. Supplier Risk
  let supplierRisk = 'UNKNOWN';
  let supplierReliabilityScore = null;
  let supplierReason = '';
  let supplierReliabilityBreakdown = null;

  if (hasSupplier) {
    const computed = calculateReliabilityScore(
      supplierObj.onTimeDeliveryRate,
      supplierObj.qualityRating
    );
    supplierReliabilityScore = computed.score;
    supplierReliabilityBreakdown = {
      formula: '(onTimeDeliveryRate * 0.7) + ((qualityRating / 5) * 100 * 0.3)',
      onTimeDeliveryRate: toNonNegativeNumber(supplierObj.onTimeDeliveryRate),
      qualityRating: toNonNegativeNumber(supplierObj.qualityRating),
      deliveryContribution: computed.deliveryComponent,
      qualityContribution: computed.qualityComponent,
    };

    if (supplierReliabilityScore < 60) {
      supplierRisk = 'HIGH';
      supplierReason = `Supplier reliability score (${supplierReliabilityScore}/100) is below 60 (HIGH supplier risk).`;
    } else if (supplierReliabilityScore < 80) {
      supplierRisk = 'MEDIUM';
      supplierReason = `Supplier reliability score (${supplierReliabilityScore}/100) is between 60 and 79.99 (MEDIUM supplier risk).`;
    } else {
      supplierRisk = 'LOW';
      supplierReason = `Supplier reliability score (${supplierReliabilityScore}/100) is 80 or above (LOW supplier risk).`;
    }
  } else {
    supplierRisk = 'UNKNOWN';
    supplierReason = 'No supplier is assigned to this product; supplier risk could not be evaluated.';
  }

  reasons.push(supplierReason);

  // Overall Risk Level = highest severity between stockoutRisk and evaluated supplierRisk
  const overallRiskLevel =
    RISK_SEVERITY[supplierRisk] > RISK_SEVERITY[stockoutRisk]
      ? supplierRisk
      : stockoutRisk;

  const riskDrivers = [];
  if (stockoutRisk === overallRiskLevel) riskDrivers.push('STOCKOUT');
  if (supplierRisk === overallRiskLevel && supplierRisk !== 'UNKNOWN') {
    riskDrivers.push('SUPPLIER');
  }

  // D. Reorder Recommendation
  // recommendedReorderQuantity = ceil(max(0, (averageDailyDemand * leadTimeDays) + safetyStock - currentStock))
  const effectiveLeadTimeDays = hasLeadTime ? averageLeadTimeDays : 0;
  const leadTimeDemand = roundTo(averageDailyDemand * effectiveLeadTimeDays, 2);
  const targetStockLevel = roundTo(leadTimeDemand + safetyStock, 2);
  const rawReorderQuantity = roundTo(targetStockLevel - currentStock, 2);
  const recommendedReorderQuantity = Math.ceil(Math.max(0, rawReorderQuantity));
  const reorderRequired = recommendedReorderQuantity > 0;
  const estimatedReorderCost = roundTo(recommendedReorderQuantity * unitPrice, 2);

  if (reorderRequired) {
    reasons.push(
      `Recommended reorder of ${recommendedReorderQuantity} unit(s) to reach target stock of ${targetStockLevel} (lead-time demand ${leadTimeDemand} + safety stock ${safetyStock} - current stock ${currentStock}).`
    );
  } else {
    reasons.push(
      `No reorder required: current stock (${currentStock}) meets or exceeds target stock level (${targetStockLevel}).`
    );
  }

  return {
    productId: String(product._id),
    productName: product.productName,
    sku: product.sku,
    category: product.category,
    currentStock,
    minimumStock,
    safetyStock,
    averageDailyDemand,
    unitPrice,
    daysOfCoverage,
    daysOfCoverageStatus,
    supplier: hasSupplier
      ? {
          _id: String(supplierObj._id),
          supplierName: supplierObj.supplierName,
          supplierCode: supplierObj.supplierCode,
          averageLeadTimeDays,
          reliabilityScore: supplierReliabilityScore,
          reliabilityBreakdown: supplierReliabilityBreakdown,
        }
      : null,
    missingSupplier: !hasSupplier,
    missingLeadTime: !hasLeadTime,
    stockoutRisk,
    supplierRisk,
    riskLevel: overallRiskLevel,
    riskDrivers,
    recommendedReorderQuantity,
    reorderRequired,
    estimatedReorderCost,
    calculations: {
      daysOfCoverage: {
        formula: 'currentStock / averageDailyDemand',
        inputs: { currentStock, averageDailyDemand },
        result: daysOfCoverage,
        status: daysOfCoverageStatus,
      },
      stockoutRisk: {
        rules: {
          HIGH: 'daysOfCoverage <= averageLeadTimeDays',
          MEDIUM: `daysOfCoverage <= averageLeadTimeDays + ${MEDIUM_BUFFER_DAYS}`,
          LOW: `daysOfCoverage > averageLeadTimeDays + ${MEDIUM_BUFFER_DAYS}`,
        },
        inputs: {
          currentStock,
          minimumStock,
          daysOfCoverage,
          averageLeadTimeDays,
          bufferDays: MEDIUM_BUFFER_DAYS,
        },
        result: stockoutRisk,
        reason: stockoutReason,
      },
      supplierRisk: {
        rules: {
          HIGH: 'reliabilityScore < 60',
          MEDIUM: '60 <= reliabilityScore < 80',
          LOW: 'reliabilityScore >= 80',
        },
        inputs: {
          reliabilityScore: supplierReliabilityScore,
          breakdown: supplierReliabilityBreakdown,
        },
        result: supplierRisk,
        reason: supplierReason,
      },
      reorderRecommendation: {
        formula: 'ceil(max(0, (averageDailyDemand * averageLeadTimeDays) + safetyStock - currentStock))',
        inputs: {
          averageDailyDemand,
          averageLeadTimeDays: effectiveLeadTimeDays,
          safetyStock,
          safetyStockSource: 'minimumStock',
          currentStock,
          unitPrice,
          leadTimeFallbackUsed: !hasLeadTime,
        },
        leadTimeDemand,
        targetStockLevel,
        rawReorderQuantity,
        recommendedReorderQuantity,
        reorderRequired,
        estimatedReorderCost,
      },
    },
    reasons,
    warnings,
  };
};

/**
 * Computes aggregate summary statistics from an array of analysed products.
 */
export const summarizeRiskAnalyses = (analyses = []) => {
  const counts = {
    totalProductsAnalysed: analyses.length,
    highRiskCount: 0,
    mediumRiskCount: 0,
    lowRiskCount: 0,
    productsRequiringReorder: 0,
    missingSupplierCount: 0,
  };

  let reliabilitySum = 0;
  let reliabilityCount = 0;

  for (const item of analyses) {
    if (item.riskLevel === 'HIGH') counts.highRiskCount += 1;
    else if (item.riskLevel === 'MEDIUM') counts.mediumRiskCount += 1;
    else counts.lowRiskCount += 1;

    if (item.reorderRequired) counts.productsRequiringReorder += 1;
    if (item.missingSupplier) counts.missingSupplierCount += 1;

    if (
      item.supplier &&
      typeof item.supplier.reliabilityScore === 'number' &&
      Number.isFinite(item.supplier.reliabilityScore)
    ) {
      reliabilitySum += item.supplier.reliabilityScore;
      reliabilityCount += 1;
    }
  }

  return {
    ...counts,
    averageSupplierReliabilityScore:
      reliabilityCount > 0 ? roundTo(reliabilitySum / reliabilityCount, 2) : null,
    suppliersEvaluatedCount: reliabilityCount,
  };
};

const fetchProductsWithSuppliers = () =>
  Product.find({})
    .populate('supplier', SUPPLIER_POPULATE_FIELDS)
    .sort({ createdAt: -1 })
    .lean();

export const getAllProductRisks = async ({ riskLevel = '', search = '' } = {}) => {
  const normalizedRiskLevel =
    typeof riskLevel === 'string' ? riskLevel.trim().toUpperCase() : '';

  if (normalizedRiskLevel && !VALID_RISK_LEVELS.has(normalizedRiskLevel)) {
    throw createHttpError(
      400,
      `Invalid riskLevel filter "${riskLevel}". Allowed values: HIGH, MEDIUM, LOW.`
    );
  }

  const products = await fetchProductsWithSuppliers();
  let analyses = products.map(analyzeProductRisk);

  // Sort highest risk first, then highest reorder quantity, then name
  analyses.sort((a, b) => {
    const severityDiff = RISK_SEVERITY[b.riskLevel] - RISK_SEVERITY[a.riskLevel];
    if (severityDiff !== 0) return severityDiff;
    const reorderDiff = b.recommendedReorderQuantity - a.recommendedReorderQuantity;
    if (reorderDiff !== 0) return reorderDiff;
    return a.productName.localeCompare(b.productName);
  });

  if (normalizedRiskLevel) {
    analyses = analyses.filter((item) => item.riskLevel === normalizedRiskLevel);
  }

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim().toLowerCase();
    analyses = analyses.filter(
      (item) =>
        item.productName.toLowerCase().includes(term) ||
        item.sku.toLowerCase().includes(term)
    );
  }

  return analyses;
};

export const getProductRiskById = async (productId) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw createHttpError(400, `Invalid product ID: "${productId}".`);
  }

  const product = await Product.findById(productId)
    .populate('supplier', SUPPLIER_POPULATE_FIELDS)
    .lean();

  if (!product) {
    throw createHttpError(404, 'Product not found.');
  }

  return analyzeProductRisk(product);
};

export const getRiskSummary = async () => {
  const products = await fetchProductsWithSuppliers();
  const analyses = products.map(analyzeProductRisk);
  return summarizeRiskAnalyses(analyses);
};
