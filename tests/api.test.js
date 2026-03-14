import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ecom-tests-'));
const dbPath = path.join(tempDir, 'db.json');

process.env.DB_FILE = dbPath;
process.env.API_KEY = 'test-api-key';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.MONGODB_URI = '';
process.env.MONGODB_DB_NAME = '';

const { createServer } = await import('../src/server.js');
const { hashPassword } = await import('../src/lib/auth.js');

let server;
let baseUrl;

async function jsonFetch(url, options = {}) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  return { response, payload };
}

test.before(async () => {
  const now = new Date().toISOString();
  const adminId = crypto.randomUUID();

  await fs.writeFile(
    dbPath,
    JSON.stringify(
      {
        users: [
          {
            id: adminId,
            name: 'Admin',
            email: 'admin@test.com',
            role: 'admin',
            passwordHash: hashPassword('Admin@123'),
            createdAt: now
          }
        ],
        categories: [],
        products: [],
        stockHistory: [],
        orders: [],
        notifications: []
      },
      null,
      2
    ),
    'utf8'
  );

  server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /api/health should return 200', async () => {
  const { response, payload } = await jsonFetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.equal(payload.status, 'ok');
});

test('POST /api/auth/signup should create a user', async () => {
  const { response, payload } = await jsonFetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test User',
      email: 'user@test.com',
      password: 'User@123'
    })
  });

  assert.equal(response.status, 201);
  assert.ok(payload.token);
  assert.equal(payload.user.email, 'user@test.com');
});

test('POST /api/auth/login should return JWT', async () => {
  const { response, payload } = await jsonFetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@test.com', password: 'Admin@123' })
  });

  assert.equal(response.status, 200);
  assert.ok(payload.token);
});

test('POST /api/categories should be protected', async () => {
  const { response } = await jsonFetch(`${baseUrl}/api/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Protected Category' })
  });

  assert.equal(response.status, 401);
});

test('Admin can create category with JWT + API key', async () => {
  const login = await jsonFetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@test.com', password: 'Admin@123' })
  });

  const token = login.payload.token;

  const { response, payload } = await jsonFetch(`${baseUrl}/api/categories`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-API-Key': 'test-api-key'
    },
    body: JSON.stringify({ name: 'Pizza', description: 'Pizza category' })
  });

  assert.equal(response.status, 201);
  assert.equal(payload.category.name, 'Pizza');
});

test('GET /api/products/search should support typo-tolerant fuzzy matching', async () => {
  const login = await jsonFetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@test.com', password: 'Admin@123' })
  });
  const token = login.payload.token;

  const createdCategory = await jsonFetch(`${baseUrl}/api/categories`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-API-Key': 'test-api-key'
    },
    body: JSON.stringify({ name: 'Burgers', description: 'Burger category' })
  });

  const categoryId = createdCategory.payload.category.id;

  await jsonFetch(`${baseUrl}/api/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-API-Key': 'test-api-key'
    },
    body: JSON.stringify({
      title: 'Classic Burger',
      description: 'Test product',
      imageUrl: 'https://example.com/burger.png',
      categoryId,
      cost: 10,
      taxPercent: 5,
      stock: 5
    })
  });

  const search = await jsonFetch(`${baseUrl}/api/products/search?q=clasik burgar`);
  assert.equal(search.response.status, 200);
  assert.ok(Array.isArray(search.payload.items));
  assert.ok(search.payload.items.some((item) => item.title === 'Classic Burger'));
});

test('Core API routes should be reachable with correct auth/role expectations', async () => {
  const loginAdmin = await jsonFetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@test.com', password: 'Admin@123' })
  });
  const adminToken = loginAdmin.payload.token;

  const signupUser = await jsonFetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Route User',
      email: 'route-user@test.com',
      password: 'User@123'
    })
  });
  const userToken = signupUser.payload.token;

  const createCategory = await jsonFetch(`${baseUrl}/api/categories`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
      'X-API-Key': 'test-api-key'
    },
    body: JSON.stringify({ name: 'Cold Drinks', description: 'Route coverage category' })
  });
  assert.equal(createCategory.response.status, 201);
  const categoryId = createCategory.payload.category.id;

  const createProduct = await jsonFetch(`${baseUrl}/api/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
      'X-API-Key': 'test-api-key'
    },
    body: JSON.stringify({
      title: 'Route Cola',
      description: 'Route coverage product',
      imageUrl: 'https://example.com/cola.png',
      categoryId,
      cost: 5,
      taxPercent: 5,
      stock: 10
    })
  });
  assert.equal(createProduct.response.status, 201);
  const productId = createProduct.payload.product.id;

  const listProducts = await jsonFetch(`${baseUrl}/api/products?page=1&pageSize=5`);
  assert.equal(listProducts.response.status, 200);

  const categoryProducts = await jsonFetch(`${baseUrl}/api/categories/${categoryId}/products?page=1&pageSize=5`);
  assert.equal(categoryProducts.response.status, 200);

  const updateStock = await jsonFetch(`${baseUrl}/api/products/${productId}/stock`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
      'X-API-Key': 'test-api-key'
    },
    body: JSON.stringify({ newStockQuantity: 15, reason: 'TEST_UPDATE' })
  });
  assert.equal(updateStock.response.status, 200);

  const placeOrder = await jsonFetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${userToken}`
    },
    body: JSON.stringify({
      items: [
        {
          productId,
          quantity: 1,
          addOns: [],
          combo: null
        }
      ]
    })
  });
  assert.equal(placeOrder.response.status, 201);
  const orderId = placeOrder.payload.order.id;

  const history = await jsonFetch(`${baseUrl}/api/orders/history`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  assert.equal(history.response.status, 200);

  const reorder = await jsonFetch(`${baseUrl}/api/orders/${orderId}/reorder`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` }
  });
  assert.equal(reorder.response.status, 201);
});
