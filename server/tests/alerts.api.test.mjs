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
  let supplierId = null;
  let productId = null;
  let poId = null;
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

    // Create risky supplier (score = 47 < 60 => SUPPLIER_RISK)
    const sup = await request('/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        supplierName: `Alert Test Supplier ${suffix}`,
        supplierCode: `ALRT-SUP-${suffix}`,
        averageLeadTimeDays: 7,
        onTimeDeliveryRate: 50,
        qualityRating: 2,
      }),
    });
    assert.equal(sup.status, 201);
    supplierId = sup.body.data._id;

    // Create low-stock high-risk product (8 < 15 => LOW_STOCK, HIGH_STOCKOUT_RISK, REORDER_REQUIRED)
    const prod = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: `Alert Test Product ${suffix}`,
        sku: `ALRT-P-${suffix}`,
        category: 'AlertTest',
        currentStock: 8,
        minimumStock: 15,
        averageDailyDemand: 4,
        unitPrice: 10,
        supplier: supplierId,
      }),
    });
    assert.equal(prod.status, 201);
    productId = prod.body.data._id;

    // Create delayed purchase order (expectedDeliveryDate in the past => PURCHASE_ORDER_DELAY)
    const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const po = await request('/purchase-orders', {
      method: 'POST',
      body: JSON.stringify({
        product: productId,
        supplier: supplierId,
        quantity: 10,
        expectedDeliveryDate: pastDate,
        source: 'MANUAL',
      }),
    });
    assert.equal(po.status, 201);
    poId = po.body.data._id;

    // 1. Evaluate alerts -> should generate all 5 alert types
    const eval1 = await request('/alerts/evaluate', { method: 'POST' });
    assert.equal(eval1.status, 200);

    const listAll = await request(`/alerts?limit=100&search=${encodeURIComponent(suffix)}`);
    assert.equal(listAll.status, 200);
    const types = new Set(listAll.body.data.map((a) => a.alertType));
    assert.ok(types.has('LOW_STOCK'), 'Missing LOW_STOCK alert');
    assert.ok(types.has('HIGH_STOCKOUT_RISK'), 'Missing HIGH_STOCKOUT_RISK alert');
    assert.ok(types.has('SUPPLIER_RISK'), 'Missing SUPPLIER_RISK alert');
    assert.ok(types.has('PURCHASE_ORDER_DELAY'), 'Missing PURCHASE_ORDER_DELAY alert');
    assert.ok(types.has('REORDER_REQUIRED'), 'Missing REORDER_REQUIRED alert');
    pass('POST /alerts/evaluate generates all 5 alert types accurately');

    // 2. Duplicate prevention: second evaluate must NOT create duplicate alerts
    const countBefore = listAll.body.pagination.total;
    const eval2 = await request('/alerts/evaluate', { method: 'POST' });
    assert.equal(eval2.status, 200);
    const listAfterDup = await request(`/alerts?limit=100&search=${encodeURIComponent(suffix)}`);
    assert.equal(listAfterDup.body.pagination.total, countBefore);
    pass('Duplicate prevention: repeated evaluation creates 0 duplicate alerts');

    // 3. Filtering & summary
    const filtered = await request(`/alerts?severity=HIGH&alertType=SUPPLIER_RISK&isRead=false`);
    assert.equal(filtered.status, 200);
    assert.ok(filtered.body.data.length >= 1);
    const summary = await request('/alerts/summary');
    assert.equal(summary.status, 200);
    assert.ok(summary.body.data.unreadCount >= 1);
    pass('GET /alerts filtering & GET /alerts/summary work accurately');

    // 4. Mark single alert as read & invalid ID validation
    const firstAlertId = listAll.body.data[0]._id;
    const badId = await request('/alerts/not-an-id');
    assert.equal(badId.status, 400);

    const markedRead = await request(`/alerts/${firstAlertId}/read`, { method: 'PATCH' });
    assert.equal(markedRead.status, 200);
    assert.equal(markedRead.body.data.isRead, true);
    pass('PATCH /alerts/:id/read marks single alert read and invalid ID returns 400');

    // 5. Mark all as read
    const allRead = await request('/alerts/read-all', { method: 'PATCH' });
    assert.equal(allRead.status, 200);
    const summaryAfterReadAll = await request('/alerts/summary');
    assert.equal(summaryAfterReadAll.body.data.unreadCount, 0);
    pass('PATCH /alerts/read-all clears unread count');

    // 6. Dismiss alert
    const dismissed = await request(`/alerts/${firstAlertId}/dismiss`, { method: 'PATCH' });
    assert.equal(dismissed.status, 200);
    assert.equal(dismissed.body.data.isDismissed, true);
    pass('PATCH /alerts/:id/dismiss hides alert from active list');

    // 7. Auto-resolve after fixing underlying data
    await request(`/products/${productId}`, {
      method: 'PUT',
      body: JSON.stringify({ currentStock: 200 }),
    });
    await request(`/suppliers/${supplierId}`, {
      method: 'PUT',
      body: JSON.stringify({ onTimeDeliveryRate: 95, qualityRating: 4.8 }),
    });
    await request(`/purchase-orders/${poId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'DELIVERED' }),
    });
    await request('/alerts/evaluate', { method: 'POST' });

    const remaining = await request(
      `/alerts?limit=100&includeDismissed=true&search=${encodeURIComponent(suffix)}`
    );
    assert.equal(remaining.status, 200);
    assert.equal(remaining.body.data.length, 0);
    pass('Alerts auto-resolve when underlying product, supplier, and PO issues are fixed');

    console.log(`\nAll ${passed.length} Alerts & Notifications API tests passed.`);
  } finally {
    if (productId) {
      await request(`/products/${productId}`, { method: 'DELETE' }).catch(() => {});
    }
    if (supplierId) {
      await request(`/suppliers/${supplierId}`, { method: 'DELETE' }).catch(() => {});
    }
  }
};

run().catch((error) => {
  console.error('TEST FAILED:', error.message);
  process.exit(1);
});
