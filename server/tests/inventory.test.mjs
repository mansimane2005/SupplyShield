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
  const uniqueSuffix = Date.now().toString(36).toUpperCase();
  const sku = `SS-TEST-${uniqueSuffix}`;
  let createdId = null;

  const passed = [];
  const pass = (name) => {
    passed.push(name);
    console.log(`PASS: ${name}`);
  };

  try {
    // 0. Health check
    const health = await request('/health');
    assert.equal(health.status, 200, `Expected 200 from /health, got ${health.status}`);
    assert.equal(health.body.database?.connected, true, 'Database must be connected');
    pass('GET /health returns 200 with connected database');

    // 1. Validation: missing required fields
    const missing = await request('/products', {
      method: 'POST',
      body: JSON.stringify({ description: 'Missing required fields' }),
    });
    assert.equal(missing.status, 400);
    assert.equal(missing.body.success, false);
    assert.ok(missing.body.errors?.productName);
    assert.ok(missing.body.errors?.sku);
    assert.ok(missing.body.errors?.category);
    pass('POST /products rejects missing required fields (400)');

    // 2. Validation: negative stock and price
    const negative = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: 'Invalid Item',
        sku: `NEG-${uniqueSuffix}`,
        category: 'Test',
        currentStock: -5,
        minimumStock: -1,
        averageDailyDemand: -2,
        unitPrice: -10,
      }),
    });
    assert.equal(negative.status, 400);
    assert.ok(negative.body.errors?.currentStock);
    assert.ok(negative.body.errors?.unitPrice);
    pass('POST /products rejects negative stock and price (400)');

    // 3. Create product
    const created = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: 'API Test Sensor',
        sku: sku.toLowerCase(), // verify normalization to uppercase
        category: 'Sensors',
        description: 'Automated verification record (will be deleted).',
        currentStock: 25,
        minimumStock: 10,
        averageDailyDemand: 3.5,
        unitPrice: 49.99,
      }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.success, true);
    assert.equal(created.body.data.sku, sku);
    assert.ok(created.body.data._id);
    assert.ok(created.body.data.createdAt);
    assert.ok(created.body.data.updatedAt);
    createdId = created.body.data._id;
    pass('POST /products creates product in MongoDB Atlas (201)');

    // 4. Duplicate SKU handling
    const duplicate = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: 'Duplicate Sensor',
        sku,
        category: 'Sensors',
      }),
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.success, false);
    pass('POST /products rejects duplicate SKU (409)');

    // 5. Get single product
    const fetched = await request(`/products/${createdId}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data._id, createdId);
    assert.equal(fetched.body.data.sku, sku);
    pass('GET /products/:id returns saved product (200)');

    // 6. Invalid MongoDB ID handling
    const badId = await request('/products/not-a-valid-id');
    assert.equal(badId.status, 400);
    pass('GET /products/:id rejects invalid ObjectId (400)');

    // 7. List products with search, category filter & pagination
    const listed = await request(
      `/products?search=${encodeURIComponent(sku)}&category=Sensors&page=1&limit=10`
    );
    assert.equal(listed.status, 200);
    assert.equal(listed.body.pagination.total, 1);
    assert.equal(listed.body.data[0]._id, createdId);
    assert.ok(Array.isArray(listed.body.meta.categories));
    pass('GET /products supports search, category filter, and pagination (200)');

    // 8. Update product + negative validation on update
    const badUpdate = await request(`/products/${createdId}`, {
      method: 'PUT',
      body: JSON.stringify({ currentStock: -3 }),
    });
    assert.equal(badUpdate.status, 400);
    pass('PUT /products/:id rejects negative stock (400)');

    const updated = await request(`/products/${createdId}`, {
      method: 'PUT',
      body: JSON.stringify({ currentStock: 8, unitPrice: 54.5 }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.currentStock, 8);
    assert.equal(updated.body.data.unitPrice, 54.5);
    pass('PUT /products/:id updates product in MongoDB Atlas (200)');

    // 9. Delete product & confirm removal
    const deleted = await request(`/products/${createdId}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    const deletedId = createdId;
    createdId = null;

    const afterDelete = await request(`/products/${deletedId}`);
    assert.equal(afterDelete.status, 404);
    pass('DELETE /products/:id deletes product and subsequent GET returns 404');

    console.log(`\nAll ${passed.length} Inventory API tests passed.`);
  } finally {
    if (createdId) {
      await request(`/products/${createdId}`, { method: 'DELETE' }).catch(() => {});
    }
  }
};

run().catch((error) => {
  console.error('TEST FAILED:', error.message);
  process.exit(1);
});
