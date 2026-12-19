import assert from 'node:assert/strict';
import { analyzeProductRisk } from '../src/services/riskService.js';
import { buildRecommendationFromAnalysis } from '../src/services/recommendationService.js';

let passed = 0;
const test = (name, fn) => {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
};

// Scenario 1: High reorder requirement
// stock=20, dailyDemand=5, leadTime=7, safetyStock=10
// daysOfCoverage = 4, risk = HIGH, recommendedReorderQuantity = 25
test('Scenario 1: High reorder requirement (coverage=4, HIGH, reorder=25)', () => {
  const analysis = analyzeProductRisk({
    _id: 'sc1',
    productName: 'Scenario 1 Item',
    sku: 'SC-1',
    category: 'Test',
    currentStock: 20,
    minimumStock: 10,
    averageDailyDemand: 5,
    unitPrice: 40,
    supplier: {
      _id: 'sup1',
      supplierName: 'Reliable Supplier',
      supplierCode: 'SUP-1',
      averageLeadTimeDays: 7,
      onTimeDeliveryRate: 95,
      qualityRating: 4.8,
    },
  });
  const rec = buildRecommendationFromAnalysis(analysis);

  assert.equal(rec.daysOfCoverage, 4);
  assert.equal(rec.stockoutRisk, 'HIGH');
  assert.equal(rec.riskLevel, 'HIGH');
  assert.equal(rec.recommendedReorderQuantity, 25);
  assert.equal(rec.reorderRequired, true);
  assert.equal(rec.canCreatePurchaseOrder, true);
  assert.equal(rec.estimatedReorderCost, 1000);
});

// Scenario 2: No reorder requirement
// stock=100, dailyDemand=5, leadTime=7, safetyStock=10
// daysOfCoverage = 20, risk = LOW, recommendedReorderQuantity = 0
test('Scenario 2: No reorder requirement (coverage=20, LOW, reorder=0)', () => {
  const analysis = analyzeProductRisk({
    _id: 'sc2',
    productName: 'Scenario 2 Item',
    sku: 'SC-2',
    category: 'Test',
    currentStock: 100,
    minimumStock: 10,
    averageDailyDemand: 5,
    unitPrice: 40,
    supplier: {
      _id: 'sup1',
      supplierName: 'Reliable Supplier',
      supplierCode: 'SUP-1',
      averageLeadTimeDays: 7,
      onTimeDeliveryRate: 95,
      qualityRating: 4.8,
    },
  });
  const rec = buildRecommendationFromAnalysis(analysis);

  assert.equal(rec.daysOfCoverage, 20);
  assert.equal(rec.stockoutRisk, 'LOW');
  assert.equal(rec.riskLevel, 'LOW');
  assert.equal(rec.recommendedReorderQuantity, 0);
  assert.equal(rec.reorderRequired, false);
  assert.equal(rec.canCreatePurchaseOrder, false);
});

// Scenario 3: Zero demand
// stock=50, dailyDemand=0
test('Scenario 3: Zero demand handled without division-by-zero or unjustified PO', () => {
  const analysis = analyzeProductRisk({
    _id: 'sc3',
    productName: 'Scenario 3 Item',
    sku: 'SC-3',
    category: 'Test',
    currentStock: 50,
    minimumStock: 10,
    averageDailyDemand: 0,
    unitPrice: 20,
    supplier: {
      _id: 'sup1',
      supplierName: 'Reliable Supplier',
      supplierCode: 'SUP-1',
      averageLeadTimeDays: 7,
      onTimeDeliveryRate: 90,
      qualityRating: 4.5,
    },
  });
  const rec = buildRecommendationFromAnalysis(analysis);

  assert.equal(rec.daysOfCoverage, null);
  assert.equal(rec.recommendedReorderQuantity, 0);
  assert.equal(rec.reorderRequired, false);
  assert.equal(rec.canCreatePurchaseOrder, false);
  assert.ok(rec.warnings.some((w) => w.includes('Average daily demand is 0')));
  assert.ok(rec.blockedReason.includes('No purchase order is justified'));
});

// Scenario 4: Missing supplier blocks PO creation even when replenishment is needed
test('Scenario 4: Missing supplier warns clearly and blocks PO creation', () => {
  const analysis = analyzeProductRisk({
    _id: 'sc4',
    productName: 'Scenario 4 Item',
    sku: 'SC-4',
    category: 'Test',
    currentStock: 2,
    minimumStock: 15,
    averageDailyDemand: 3,
    unitPrice: 12,
    supplier: null,
  });
  const rec = buildRecommendationFromAnalysis(analysis);

  assert.equal(rec.missingSupplier, true);
  assert.equal(rec.supplierRisk, 'UNKNOWN');
  assert.equal(rec.reorderRequired, true);
  assert.equal(rec.canCreatePurchaseOrder, false);
  assert.ok(rec.blockedReason.includes('supplier must be assigned'));
  assert.ok(rec.warnings.some((w) => w.includes('Supplier information is missing')));
});

console.log(`\nAll ${passed} Reorder Recommendation unit tests passed.`);
