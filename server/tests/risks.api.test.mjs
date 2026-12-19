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
    // 0. Health check
    const health = await request('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.database?.connected, true);
    pass('GET /health returns 200 with connected database');

    // Create a reliable supplier (leadTime 5d, delivery 90%, quality 4.5 -> score 90, LOW supplier risk)
    const sup = await request('/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        supplierName: 'Risk Test Reliable Supplier',
        supplierCode: `RSK-SUP-${suffix}`,
        averageLeadTimeDays: 5,
        onTimeDeliveryRate: 90,
        qualityRating: 4.5,
      }),
    });
    assert.equal(sup.status, 201);
    const supplierId = sup.body.data._id;
    createdSupplierIds.push(supplierId);

    // Product 1: HIGH stockout risk (10 / 4 = 2.5d <= 5d)
    const pHigh = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Risk High Item ${suffix}`,
        sku: `RSK-HI-${suffix}`,
        category: 'RiskTest',
        currentStock: 10,
        minimumStock: 8,
        averageDailyDemand: 4,
        unitPrice: 20,
        supplier: supplierId,
      }),
    });
    assert.equal(pHigh.status, 201);
    createdProductIds.push(pHigh.body.data._id);

    // Product 2: MEDIUM stockout risk (14 / 2 = 7d; 5 < 7 <= 8)
    const pMed = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Risk Med Item ${suffix}`,
        sku: `RSK-MD-${suffix}`,
        category: 'RiskTest',
        currentStock: 14,
        minimumStock: 5,
        averageDailyDemand: 2,
        unitPrice: 15,
        supplier: supplierId,
      }),
    });
    assert.equal(pMed.status, 201);
    createdProductIds.push(pMed.body.data._id);

    // Product 3: Missing supplier + zero demand (stock 20 > minStock 10 -> LOW)
    const pNoSup = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Risk NoSup Item ${suffix}`,
        sku: `RSK-NS-${suffix}`,
        category: 'RiskTest',
        currentStock: 20,
        minimumStock: 10,
        averageDailyDemand: 0,
        unitPrice: 5,
        supplier: null,
      }),
    });
    assert.equal(pNoSup.status, 201);
    createdProductIds.push(pNoSup.body.data._id);

    // 1. GET /risks/summary
    const summary = await request('/risks/summary');
    assert.equal(summary.status, 200);
    assert.ok(summary.body.data.totalProductsAnalysed >= 3);
    assert.ok(summary.body.data.highRiskCount >= 1);
    assert.ok(summary.body.data.mediumRiskCount >= 1);
    assert.ok(summary.body.data.lowRiskCount >= 1);
    assert.ok(summary.body.data.productsRequiringReorder >= 2);
    pass('GET /risks/summary returns live aggregate risk metrics (200)');

    // 2. GET /risks filtered by search + riskLevel
    const filtered = await request(`/risks?riskLevel=HIGH&search=RSK-HI-${suffix}`);
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.length, 1);
    assert.equal(filtered.body.data[0].riskLevel, 'HIGH');
    assert.equal(filtered.body.data[0].daysOfCoverage, 2.5);
    // ceil(max(0, (4 * 5) + 8 - 10)) = 18
    assert.equal(filtered.body.data[0].recommendedReorderQuantity, 18);
    pass('GET /risks filters by riskLevel and SKU search accurately (200)');

    // 3. Invalid riskLevel filter
    const badFilter = await request('/risks?riskLevel=CRITICAL');
    assert.equal(badFilter.status, 400);
    pass('GET /risks rejects invalid riskLevel filter (400)');

    // 4. GET /risks/:productId detailed breakdown
    const detailMed = await request(`/risks/${pMed.body.data._id}`);
    assert.equal(detailMed.status, 200);
    assert.equal(detailMed.body.data.daysOfCoverage, 7);
    assert.equal(detailMed.body.data.stockoutRisk, 'MEDIUM');
    assert.equal(detailMed.body.data.supplierRisk, 'LOW');
    assert.equal(detailMed.body.data.riskLevel, 'MEDIUM');
    // ceil(max(0, (2 * 5) + 5 - 14)) = 1
    assert.equal(detailMed.body.data.recommendedReorderQuantity, 1);
    assert.ok(detailMed.body.data.calculations?.reorderRecommendation);
    pass('GET /risks/:productId returns full calculation breakdown (200)');

    const detailNoSup = await request(`/risks/${pNoSup.body.data._id}`);
    assert.equal(detailNoSup.status, 200);
    assert.equal(detailNoSup.body.data.daysOfCoverage, null);
    assert.equal(detailNoSup.body.data.missingSupplier, true);
    assert.equal(detailNoSup.body.data.supplierRisk, 'UNKNOWN');
    assert.ok(detailNoSup.body.data.warnings.length >= 2);
    pass('GET /risks/:productId handles missing supplier & zero demand (200)');

    // 5. Invalid productId & missing productId
    const badId = await request('/risks/not-an-id');
    assert.equal(badId.status, 400);
    const missingId = await request('/risks/507f1f77bcf86cd799439011');
    assert.equal(missingId.status, 404);
    pass('GET /risks/:productId rejects invalid ID (400) and missing ID (404)');

    console.log(`\nAll ${passed.length} Risk Intelligence API tests passed.`);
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
