import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_URL || 'http://localhost:5000/api/v1';

const request = async (path, options = {}) => {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json();
  return { status: response.status, body };
};

const run = async () => {
  const suffix = Date.now().toString(36).toUpperCase();
  const createdProductIds = [];
  const createdSupplierIds = [];
  const passed = [];
  const pass = (name) => {
    passed.push(name);
    console.log(`PASS: ${name}`);
  };

  try {
    // Health check
    const health = await request('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.database?.connected, true);
    pass('GET /health returns 200 with connected database');

    // Reliable supplier (lead time = 7 days)
    const sup = await request('/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        supplierName: 'Rec Test Supplier',
        supplierCode: `REC-SUP-${suffix}`,
        averageLeadTimeDays: 7,
        onTimeDeliveryRate: 95,
        qualityRating: 4.8,
      }),
    });
    assert.equal(sup.status, 201);
    const supplierId = sup.body.data._id;
    createdSupplierIds.push(supplierId);

    // Scenario 1: stock=20, demand=5, leadTime=7, safetyStock=10 => coverage=4, HIGH, reorder=25
    const p1 = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Scenario 1 High ${suffix}`,
        sku: `REC-S1-${suffix}`,
        category: 'RecTest',
        currentStock: 20,
        minimumStock: 10,
        averageDailyDemand: 5,
        unitPrice: 40,
        supplier: supplierId,
      }),
    });
    assert.equal(p1.status, 201);
    const p1Id = p1.body.data._id;
    createdProductIds.push(p1Id);

    // Scenario 2: stock=100, demand=5, leadTime=7, safetyStock=10 => coverage=20, LOW, reorder=0
    const p2 = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Scenario 2 Sufficient ${suffix}`,
        sku: `REC-S2-${suffix}`,
        category: 'RecTest',
        currentStock: 100,
        minimumStock: 10,
        averageDailyDemand: 5,
        unitPrice: 40,
        supplier: supplierId,
      }),
    });
    assert.equal(p2.status, 201);
    const p2Id = p2.body.data._id;
    createdProductIds.push(p2Id);

    // Scenario 3: stock=50, demand=0 => no div-by-zero, excluded from replenishment list
    const p3 = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Scenario 3 ZeroDemand ${suffix}`,
        sku: `REC-S3-${suffix}`,
        category: 'RecTest',
        currentStock: 50,
        minimumStock: 10,
        averageDailyDemand: 0,
        unitPrice: 20,
        supplier: supplierId,
      }),
    });
    assert.equal(p3.status, 201);
    const p3Id = p3.body.data._id;
    createdProductIds.push(p3Id);

    // Verify Scenario 1 appears in /recommendations with exact qty=25
    const recList1 = await request(`/recommendations?search=REC-S1-${suffix}&riskLevel=HIGH`);
    assert.equal(recList1.status, 200);
    assert.equal(recList1.body.data.length, 1);
    assert.equal(recList1.body.data[0].daysOfCoverage, 4);
    assert.equal(recList1.body.data[0].recommendedReorderQuantity, 25);
    assert.equal(recList1.body.data[0].canCreatePurchaseOrder, true);
    pass('Scenario 1 appears in GET /recommendations with coverage=4, HIGH, qty=25');

    // Verify Scenario 2 & Scenario 3 do NOT appear in replenishment list
    const recList2 = await request(`/recommendations?search=REC-S2-${suffix}`);
    assert.equal(recList2.status, 200);
    assert.equal(recList2.body.data.length, 0);
    pass('Scenario 2 (reorder=0) excluded from replenishment list');

    const recList3 = await request(`/recommendations?search=REC-S3-${suffix}`);
    assert.equal(recList3.status, 200);
    assert.equal(recList3.body.data.length, 0);
    const recDetail3 = await request(`/recommendations/${p3Id}`);
    assert.equal(recDetail3.status, 200);
    assert.equal(recDetail3.body.data.daysOfCoverage, null);
    assert.equal(recDetail3.body.data.canCreatePurchaseOrder, false);
    pass('Scenario 3 (zero demand) excluded from list and explained in detail endpoint');

    // Scenario 4: Missing supplier blocks PO creation (400)
    const p4 = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Scenario 4 NoSupplier ${suffix}`,
        sku: `REC-S4-${suffix}`,
        category: 'RecTest',
        currentStock: 2,
        minimumStock: 10,
        averageDailyDemand: 3,
        unitPrice: 12,
        supplier: null,
      }),
    });
    assert.equal(p4.status, 201);
    createdProductIds.push(p4.body.data._id);

    const recList4 = await request(`/recommendations?search=REC-S4-${suffix}`);
    assert.equal(recList4.status, 200);
    assert.equal(recList4.body.data.length, 1);
    assert.equal(recList4.body.data[0].missingSupplier, true);
    assert.equal(recList4.body.data[0].canCreatePurchaseOrder, false);

    const blockedPo = await request('/purchase-orders', {
      method: 'POST',
      body: JSON.stringify({
        product: p4.body.data._id,
        supplier: '',
        quantity: 8,
        source: 'RECOMMENDATION',
      }),
    });
    assert.equal(blockedPo.status, 400);
    pass('Scenario 4: Missing supplier flagged and PO creation blocked (400)');

    // Scenario 5: Purchase Order integration (modify qty 25 -> 30, verify stock unchanged on create)
    const poRes = await request('/purchase-orders', {
      method: 'POST',
      body: JSON.stringify({
        product: p1Id,
        supplier: supplierId,
        quantity: 30,
        source: 'RECOMMENDATION',
        notes: 'API integration test order',
      }),
    });
    assert.equal(poRes.status, 201);
    assert.equal(poRes.body.data.quantity, 30);
    assert.equal(poRes.body.data.unitPrice, 40);
    assert.equal(poRes.body.data.subtotal, 1200);
    assert.equal(poRes.body.data.totalAmount, 1200);
    assert.equal(poRes.body.data.status, 'PENDING');
    assert.equal(poRes.body.data.stockApplied, false);
    const poId = poRes.body.data._id;
    pass('Scenario 5: POST /purchase-orders persists PO with authoritative totals (201)');

    // Confirm inventory stock was NOT deducted or altered on creation
    const prodAfterCreate = await request(`/products/${p1Id}`);
    assert.equal(prodAfterCreate.body.data.currentStock, 20);
    pass('Scenario 5: Inventory stock unchanged (20) after PO creation');

    // Confirm delivering PO adds stock ONCE (+30 => 50)
    const delivered = await request(`/purchase-orders/${poId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'DELIVERED' }),
    });
    assert.equal(delivered.status, 200);
    assert.equal(delivered.body.data.stockApplied, true);
    assert.equal(delivered.body.data.product.currentStock, 50);

    // Retrying DELIVERED must be rejected (409) so stock is never double-applied
    const doubleDeliver = await request(`/purchase-orders/${poId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'DELIVERED' }),
    });
    assert.equal(doubleDeliver.status, 409);
    const prodAfterRetry = await request(`/products/${p1Id}`);
    assert.equal(prodAfterRetry.body.data.currentStock, 50);
    pass('Scenario 5: Delivery updates stock once (20 -> 50) and blocks double delivery (409)');

    // Reject invalid recommendation ID / missing ID
    const badId = await request('/recommendations/invalid-id');
    assert.equal(badId.status, 400);
    const missingId = await request('/recommendations/507f1f77bcf86cd799439011');
    assert.equal(missingId.status, 404);
    pass('GET /recommendations/:productId rejects invalid ID (400) and missing ID (404)');

    console.log(`\nAll ${passed.length} Reorder Recommendation & PO API tests passed.`);
    console.log(
      'NOTE: The test purchase order record was left in MongoDB purchaseorders for audit safety (no DELETE PO endpoint).'
    );
  } finally {
    for (const pid of createdProductIds) {
      await request(`/products/${pid}`, { method: 'DELETE' }).catch(() => {});
    }
    for (const sid of createdSupplierIds) {
      await request(`/suppliers/${sid}`, { method: 'DELETE' }).catch(() => {});
    }
  }
};

run().catch((error) => {
  console.error('TEST FAILED:', error.message);
  process.exit(1);
});
