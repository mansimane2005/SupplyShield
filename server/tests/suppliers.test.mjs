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
  const supplierCode = `SUP-TEST-${suffix}`;
  const productSku = `SKU-SUP-${suffix}`;
  let supplierId = null;
  let productId = null;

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

    // 1. Missing required fields
    const missing = await request('/suppliers', {
      method: 'POST',
      body: JSON.stringify({ contactPerson: 'No Name Or Code' }),
    });
    assert.equal(missing.status, 400);
    assert.ok(missing.body.errors?.supplierName);
    assert.ok(missing.body.errors?.supplierCode);
    pass('POST /suppliers rejects missing required fields (400)');

    // 2. Invalid email and out-of-range numbers
    const invalid = await request('/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        supplierName: 'Invalid Supplier',
        supplierCode: `BAD-${suffix}`,
        email: 'not-an-email',
        averageLeadTimeDays: -3,
        onTimeDeliveryRate: 120,
        qualityRating: 6.5,
      }),
    });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.errors?.email);
    assert.ok(invalid.body.errors?.averageLeadTimeDays);
    assert.ok(invalid.body.errors?.onTimeDeliveryRate);
    assert.ok(invalid.body.errors?.qualityRating);
    pass('POST /suppliers rejects invalid email and out-of-range metrics (400)');

    // 3. Create supplier and verify exact 70/30 reliability score formula
    // (90 * 0.7) + ((4.5 / 5) * 100 * 0.3) = 63 + 27 = 90
    const created = await request('/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        supplierName: 'Test Logistics Co',
        supplierCode: supplierCode.toLowerCase(),
        contactPerson: 'QA Contact',
        email: 'QA@Example.com',
        phone: '+1-555-0100',
        address: '100 Verification Way',
        category: 'Logistics',
        averageLeadTimeDays: 5,
        onTimeDeliveryRate: 90,
        qualityRating: 4.5,
      }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.supplierCode, supplierCode);
    assert.equal(created.body.data.email, 'qa@example.com');
    assert.equal(created.body.data.reliabilityScore, 90);
    assert.equal(created.body.data.reliabilityTier, 'High');
    assert.equal(created.body.data.reliabilityBreakdown.deliveryContribution, 63);
    assert.equal(created.body.data.reliabilityBreakdown.qualityContribution, 27);
    supplierId = created.body.data._id;
    pass('POST /suppliers persists supplier and calculates reliabilityScore=90 (201)');

    // 4. Duplicate supplier code
    const dup = await request('/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        supplierName: 'Duplicate Supplier',
        supplierCode,
      }),
    });
    assert.equal(dup.status, 409);
    pass('POST /suppliers rejects duplicate supplierCode (409)');

    // 5. Get single supplier + invalid ObjectId
    const fetched = await request(`/suppliers/${supplierId}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data._id, supplierId);
    pass('GET /suppliers/:id returns supplier details (200)');

    const badId = await request('/suppliers/invalid-id-value');
    assert.equal(badId.status, 400);
    pass('GET /suppliers/:id rejects invalid ObjectId (400)');

    // 6. Search, category filter, reliability tier filter, pagination
    const listed = await request(
      `/suppliers?search=${encodeURIComponent(supplierCode)}&category=Logistics&reliabilityTier=high&page=1&limit=10`
    );
    assert.equal(listed.status, 200);
    assert.equal(listed.body.pagination.total, 1);
    assert.equal(listed.body.data[0]._id, supplierId);
    assert.ok(Array.isArray(listed.body.meta.categories));
    pass('GET /suppliers supports search, filters, and pagination (200)');

    // 7. Partial update recalculates reliabilityScore
    // delivery stays 90 (63), quality becomes 2.5 -> (2.5 / 5)*100*0.3 = 15 => total 78 (Moderate)
    const updated = await request(`/suppliers/${supplierId}`, {
      method: 'PUT',
      body: JSON.stringify({ qualityRating: 2.5 }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.reliabilityScore, 78);
    assert.equal(updated.body.data.reliabilityTier, 'Moderate');
    pass('PUT /suppliers/:id recalculates reliabilityScore=78 on partial update (200)');

    // 8. Reject non-existent supplier reference when creating a product
    const badSupplierRef = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: 'Ghost Supplier Product',
        sku: `GHOST-${suffix}`,
        category: 'Test',
        supplier: '507f1f77bcf86cd799439011',
      }),
    });
    assert.equal(badSupplierRef.status, 400);
    pass('POST /products rejects nonexistent supplier reference (400)');

    // 9. Link product to supplier & confirm safe deletion prevention
    const linkedProduct = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        productName: 'Linked Test Widget',
        sku: productSku,
        category: 'Components',
        currentStock: 10,
        minimumStock: 5,
        averageDailyDemand: 1,
        unitPrice: 12.5,
        supplier: supplierId,
      }),
    });
    assert.equal(linkedProduct.status, 201);
    assert.equal(linkedProduct.body.data.supplier?.supplierCode, supplierCode);
    productId = linkedProduct.body.data._id;
    pass('POST /products links supplier and populates reference (201)');

    const blockedDelete = await request(`/suppliers/${supplierId}`, {
      method: 'DELETE',
    });
    assert.equal(blockedDelete.status, 409);
    pass('DELETE /suppliers/:id blocks deletion while products reference it (409)');

    // 10. Unlink & clean up product, then delete supplier
    const unlinked = await request(`/products/${productId}`, {
      method: 'PUT',
      body: JSON.stringify({ supplier: null }),
    });
    assert.equal(unlinked.status, 200);
    assert.equal(unlinked.body.data.supplier, null);

    const deletedProd = await request(`/products/${productId}`, { method: 'DELETE' });
    assert.equal(deletedProd.status, 200);
    productId = null;

    const deletedSup = await request(`/suppliers/${supplierId}`, { method: 'DELETE' });
    assert.equal(deletedSup.status, 200);
    const removedId = supplierId;
    supplierId = null;

    const afterDelete = await request(`/suppliers/${removedId}`);
    assert.equal(afterDelete.status, 404);
    pass('DELETE /suppliers/:id succeeds after unlinking products (200 -> 404)');

    console.log(`\nAll ${passed.length} Supplier API tests passed.`);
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
