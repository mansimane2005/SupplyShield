import assert from 'node:assert/strict';
import { buildCandidateAlerts } from '../src/services/alertService.js';

let passed = 0;
const test = (name, fn) => {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
};

const now = new Date('2026-12-20T12:00:00Z');
const yesterday = new Date('2026-12-19T12:00:00Z');
const nextWeek = new Date('2026-12-27T12:00:00Z');

test('Generates all 5 alert types accurately from live records', () => {
  const lowSupplier = {
    _id: 'sup-low',
    supplierName: 'Risky Freight',
    supplierCode: 'SUP-RSK',
    averageLeadTimeDays: 7,
    onTimeDeliveryRate: 50,
    qualityRating: 2, // 35 + 12 = 47 (< 60 -> SUPPLIER_RISK)
    reliabilityScore: 47,
  };

  const goodSupplier = {
    _id: 'sup-good',
    supplierName: 'Steady Co',
    supplierCode: 'SUP-STD',
    averageLeadTimeDays: 5,
    onTimeDeliveryRate: 95,
    qualityRating: 4.8, // 95.3 (>= 80 -> no SUPPLIER_RISK)
    reliabilityScore: 95.3,
  };

  const products = [
    {
      _id: 'prod-1',
      productName: 'Critical Valve',
      sku: 'CV-01',
      category: 'Mechanical',
      currentStock: 8,
      minimumStock: 15, // < minStock => LOW_STOCK
      averageDailyDemand: 4, // coverage 2 <= 7 => HIGH_STOCKOUT_RISK & REORDER_REQUIRED
      unitPrice: 25,
      supplier: lowSupplier,
    },
    {
      _id: 'prod-2',
      productName: 'Healthy Box',
      sku: 'HB-02',
      category: 'Packaging',
      currentStock: 200,
      minimumStock: 20,
      averageDailyDemand: 2,
      unitPrice: 2,
      supplier: goodSupplier,
    },
  ];

  const purchaseOrders = [
    {
      _id: 'po-delayed',
      orderNumber: 'PO-DELAY-1',
      status: 'ORDERED',
      expectedDeliveryDate: yesterday,
      product: products[0],
      supplier: lowSupplier,
    },
    {
      _id: 'po-future',
      orderNumber: 'PO-OK-2',
      status: 'ORDERED',
      expectedDeliveryDate: nextWeek,
      product: products[0],
      supplier: lowSupplier,
    },
    {
      _id: 'po-delivered',
      orderNumber: 'PO-DONE-3',
      status: 'DELIVERED',
      expectedDeliveryDate: yesterday,
      product: products[0],
      supplier: lowSupplier,
    },
    {
      _id: 'po-cancelled',
      orderNumber: 'PO-CANC-4',
      status: 'CANCELLED',
      expectedDeliveryDate: yesterday,
      product: products[0],
      supplier: lowSupplier,
    },
  ];

  const candidates = buildCandidateAlerts({
    products,
    suppliers: [lowSupplier, goodSupplier],
    purchaseOrders,
    now,
  });

  // Expected exact dedupe keys (5 alerts — none for healthy product, good supplier, future/delivered/cancelled POs)
  assert.ok(candidates.has('LOW_STOCK:prod-1'));
  assert.ok(candidates.has('HIGH_STOCKOUT_RISK:prod-1'));
  assert.ok(candidates.has('REORDER_REQUIRED:prod-1'));
  assert.ok(candidates.has('SUPPLIER_RISK:sup-low'));
  assert.ok(candidates.has('PURCHASE_ORDER_DELAY:po-delayed'));
  assert.equal(candidates.size, 5);
});

test('Resolved conditions produce zero candidate alerts', () => {
  const goodSupplier = {
    _id: 'sup-ok',
    supplierName: 'Healthy Supplier',
    supplierCode: 'SUP-OK',
    averageLeadTimeDays: 4,
    onTimeDeliveryRate: 92,
    qualityRating: 4.5,
  };
  const products = [
    {
      _id: 'prod-ok',
      productName: 'Restocked Item',
      sku: 'RI-01',
      category: 'Test',
      currentStock: 100,
      minimumStock: 10,
      averageDailyDemand: 3,
      unitPrice: 10,
      supplier: goodSupplier,
    },
  ];
  const candidates = buildCandidateAlerts({
    products,
    suppliers: [goodSupplier],
    purchaseOrders: [],
    now,
  });
  assert.equal(candidates.size, 0);
});

console.log(`\nAll ${passed} Alert Evaluation unit tests passed.`);
