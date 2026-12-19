import assert from 'node:assert/strict';
import {
  analyzeProductRisk,
  summarizeRiskAnalyses,
} from '../src/services/riskService.js';

let passed = 0;
const test = (name, fn) => {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
};

// 1. HIGH stockout risk (daysOfCoverage <= leadTime) + reorder ceiling math
test('HIGH stockout risk & reorder rounding', () => {
  const result = analyzeProductRisk({
    _id: 'p1',
    productName: 'Hydraulic Valve',
    sku: 'HV-100',
    category: 'Mechanical',
    currentStock: 18,
    minimumStock: 15,
    averageDailyDemand: 4.2,
    unitPrice: 25,
    supplier: {
      _id: 's1',
      supplierName: 'Reliable Parts',
      supplierCode: 'SUP-REL',
      averageLeadTimeDays: 5,
      onTimeDeliveryRate: 92,
      qualityRating: 4.5, // 64.4 + 27 = 91.4 -> LOW supplier risk
    },
  });

  // daysOfCoverage = 18 / 4.2 = 4.29 <= 5 => HIGH stockout risk
  assert.equal(result.daysOfCoverage, 4.29);
  assert.equal(result.stockoutRisk, 'HIGH');
  assert.equal(result.supplier.reliabilityScore, 91.4);
  assert.equal(result.supplierRisk, 'LOW');
  assert.equal(result.riskLevel, 'HIGH');
  // reorder = ceil(max(0, (4.2 * 5) + 15 - 18)) = ceil(21 + 15 - 18) = ceil(18) = 18
  assert.equal(result.recommendedReorderQuantity, 18);
  assert.equal(result.reorderRequired, true);
  assert.equal(result.estimatedReorderCost, 450);
});

// 2. MEDIUM stockout risk (leadTime < daysOfCoverage <= leadTime + 3) + fractional ceil
test('MEDIUM stockout risk & fractional reorder ceil', () => {
  const result = analyzeProductRisk({
    _id: 'p2',
    productName: 'Circuit Relay',
    sku: 'CR-200',
    category: 'Electronics',
    currentStock: 21,
    minimumStock: 10,
    averageDailyDemand: 3,
    unitPrice: 12.5,
    supplier: {
      _id: 's2',
      supplierName: 'Mid Tier Electronics',
      supplierCode: 'SUP-MID',
      averageLeadTimeDays: 5,
      onTimeDeliveryRate: 70,
      qualityRating: 3.5, // 49 + 21 = 70 -> MEDIUM supplier risk
    },
  });

  // daysOfCoverage = 21 / 3 = 7 -> 5 < 7 <= 8 => MEDIUM
  assert.equal(result.daysOfCoverage, 7);
  assert.equal(result.stockoutRisk, 'MEDIUM');
  assert.equal(result.supplier.reliabilityScore, 70);
  assert.equal(result.supplierRisk, 'MEDIUM');
  assert.equal(result.riskLevel, 'MEDIUM');
  // reorder = ceil(max(0, (3 * 5) + 10 - 21)) = ceil(4) = 4
  assert.equal(result.recommendedReorderQuantity, 4);

  // Fractional rounding check: demand 2.3 * leadTime 5 + 10 - 20.1 = 11.5 + 10 - 20.1 = 1.4 -> ceil = 2
  const fractional = analyzeProductRisk({
    _id: 'p2b',
    productName: 'Copper Wire',
    sku: 'CW-201',
    category: 'Electronics',
    currentStock: 20.1,
    minimumStock: 10,
    averageDailyDemand: 2.3,
    unitPrice: 10,
    supplier: {
      _id: 's2',
      supplierName: 'Mid Tier Electronics',
      supplierCode: 'SUP-MID',
      averageLeadTimeDays: 5,
      onTimeDeliveryRate: 90,
      qualityRating: 4.5,
    },
  });
  assert.equal(fractional.recommendedReorderQuantity, 2);
});

// 3. LOW stockout risk, but HIGH supplier risk (< 60) drives overall risk HIGH
test('HIGH supplier risk (< 60) elevates overall riskLevel to HIGH', () => {
  const result = analyzeProductRisk({
    _id: 'p3',
    productName: 'Steel Bolt Pack',
    sku: 'SB-300',
    category: 'Fasteners',
    currentStock: 200,
    minimumStock: 20,
    averageDailyDemand: 5,
    unitPrice: 3,
    supplier: {
      _id: 's3',
      supplierName: 'Late Freight Co',
      supplierCode: 'SUP-LOW',
      averageLeadTimeDays: 7,
      onTimeDeliveryRate: 50,
      qualityRating: 2.5, // 35 + 15 = 50 -> HIGH supplier risk
    },
  });

  // daysOfCoverage = 40 > 10 => LOW stockout risk
  assert.equal(result.daysOfCoverage, 40);
  assert.equal(result.stockoutRisk, 'LOW');
  assert.equal(result.supplier.reliabilityScore, 50);
  assert.equal(result.supplierRisk, 'HIGH');
  assert.equal(result.riskLevel, 'HIGH');
  assert.deepEqual(result.riskDrivers, ['SUPPLIER']);
  assert.equal(result.recommendedReorderQuantity, 0);
  assert.equal(result.reorderRequired, false);
});

// 4. Zero demand (no division by zero) + missing supplier warning
test('Zero demand and missing supplier handled safely', () => {
  const result = analyzeProductRisk({
    _id: 'p4',
    productName: 'Spare Gasket',
    sku: 'SG-400',
    category: 'Spares',
    currentStock: 5,
    minimumStock: 10,
    averageDailyDemand: 0,
    unitPrice: 8,
    supplier: null,
  });

  assert.equal(result.daysOfCoverage, null);
  assert.equal(result.daysOfCoverageStatus, 'no_demand_stock_available');
  assert.equal(result.missingSupplier, true);
  assert.equal(result.missingLeadTime, true);
  assert.equal(result.supplierRisk, 'UNKNOWN');
  // Falls back to minimumStock: 5 < 10 -> HIGH
  assert.equal(result.stockoutRisk, 'HIGH');
  assert.equal(result.riskLevel, 'HIGH');
  // Reorder with 0 demand and lead-time fallback 0: max(0, 0 + 10 - 5) = 5
  assert.equal(result.recommendedReorderQuantity, 5);
  assert.ok(result.warnings.length >= 2);
});

// 5. Missing supplier with healthy stock above minimumStock
test('Missing supplier above minimumStock returns LOW with warning', () => {
  const result = analyzeProductRisk({
    _id: 'p5',
    productName: 'Packaging Box',
    sku: 'PB-500',
    category: 'Packaging',
    currentStock: 50,
    minimumStock: 15,
    averageDailyDemand: 2,
    unitPrice: 1.5,
    supplier: null,
  });

  assert.equal(result.daysOfCoverage, 25);
  assert.equal(result.missingSupplier, true);
  assert.equal(result.stockoutRisk, 'LOW');
  assert.equal(result.riskLevel, 'LOW');
  assert.ok(result.warnings.some((w) => w.includes('Supplier information is missing')));
});

// 6. Summary aggregation
test('summarizeRiskAnalyses aggregates counts and average reliability accurately', () => {
  const sample = [
    analyzeProductRisk({
      _id: 'a',
      productName: 'A',
      sku: 'A1',
      category: 'Cat',
      currentStock: 0,
      minimumStock: 5,
      averageDailyDemand: 2,
      unitPrice: 10,
      supplier: {
        _id: 's1',
        supplierName: 'S1',
        supplierCode: 'S1',
        averageLeadTimeDays: 4,
        onTimeDeliveryRate: 90,
        qualityRating: 5, // 63 + 30 = 93
      },
    }),
    analyzeProductRisk({
      _id: 'b',
      productName: 'B',
      sku: 'B1',
      category: 'Cat',
      currentStock: 100,
      minimumStock: 10,
      averageDailyDemand: 2,
      unitPrice: 5,
      supplier: {
        _id: 's2',
        supplierName: 'S2',
        supplierCode: 'S2',
        averageLeadTimeDays: 5,
        onTimeDeliveryRate: 80,
        qualityRating: 4.5, // 56 + 27 = 83
      },
    }),
  ];

  const summary = summarizeRiskAnalyses(sample);
  assert.equal(summary.totalProductsAnalysed, 2);
  assert.equal(summary.highRiskCount, 1);
  assert.equal(summary.mediumRiskCount, 0);
  assert.equal(summary.lowRiskCount, 1);
  assert.equal(summary.productsRequiringReorder, 1);
  assert.equal(summary.averageSupplierReliabilityScore, 88);
});

console.log(`\nAll ${passed} Risk Calculation unit tests passed.`);
