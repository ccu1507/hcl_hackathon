import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';

import './lib/env.js';
import { issueJwt, verifyJwt, hashPassword, verifyPassword } from './lib/auth.js';
import { readDb, writeDb } from './lib/db.js';
import { fuzzyScore, normalizeText, paginate, parseJsonBody, sendError, sendJson } from './lib/http.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const UI_DIST_DIR = path.join(ROOT_DIR, 'client', 'dist');

const API_KEY = process.env.API_KEY || 'hackathon-api-key';
const PORT = Number.parseInt(process.env.PORT || '3000', 10);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function getBearerToken(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) {
    return null;
  }
  return auth.slice(7).trim();
}

function requireApiKey(req, res) {
  const key = req.headers['x-api-key'];
  if (!key) {
    sendError(res, 401, 'API_KEY_MISSING', 'X-API-Key header is required for this endpoint.');
    return false;
  }
  if (key !== API_KEY) {
    sendError(res, 403, 'API_KEY_INVALID', 'Invalid API key.');
    return false;
  }
  return true;
}

function requireAdmin(user, res) {
  if (!user || user.role !== 'admin') {
    sendError(res, 403, 'FORBIDDEN', 'Admin role is required.');
    return false;
  }
  return true;
}

function nowIso() {
  return new Date().toISOString();
}

async function resolveAuthUser(req, db, res) {
  const token = getBearerToken(req);
  if (!token) {
    sendError(res, 401, 'JWT_MISSING', 'Authorization Bearer token is required.');
    return null;
  }

  const payload = verifyJwt(token);
  if (!payload?.sub) {
    sendError(res, 401, 'JWT_INVALID', 'Invalid or expired JWT token.');
    return null;
  }

  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    sendError(res, 401, 'USER_NOT_FOUND', 'User from token was not found.');
    return null;
  }

  return user;
}

function withCategoryInfo(product, categories) {
  const category = categories.find((c) => c.id === product.categoryId);
  return {
    ...product,
    categoryName: category?.name || null
  };
}

function buildOrder(db, user, items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: ['items must be a non-empty array'] };
  }

  const errors = [];
  let subtotal = 0;
  let taxTotal = 0;
  const normalizedItems = [];

  for (let i = 0; i < items.length; i += 1) {
    const line = items[i] || {};
    const product = db.products.find((p) => p.id === line.productId);
    const quantity = Number.parseInt(line.quantity, 10);

    if (!product) {
      errors.push(`Line ${i + 1}: product not found`);
      continue;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      errors.push(`Line ${i + 1}: quantity must be a positive integer`);
      continue;
    }
    if (product.stock < quantity) {
      errors.push(`Line ${i + 1}: insufficient stock for ${product.title}`);
      continue;
    }

    const addOns = Array.isArray(line.addOns)
      ? line.addOns
          .filter((a) => a && typeof a.name === 'string')
          .map((a) => ({ name: a.name, price: Number(a.price) || 0 }))
      : [];

    const combo = line.combo && typeof line.combo.name === 'string'
      ? { name: line.combo.name, extraPrice: Number(line.combo.extraPrice) || 0 }
      : null;

    const extras = addOns.reduce((sum, a) => sum + a.price, 0) + (combo?.extraPrice || 0);
    const unitBase = Number(product.cost) + extras;
    const lineSubtotal = unitBase * quantity;
    const lineTax = (lineSubtotal * Number(product.taxPercent || 0)) / 100;

    subtotal += lineSubtotal;
    taxTotal += lineTax;

    normalizedItems.push({
      productId: product.id,
      title: product.title,
      quantity,
      unitCost: Number(product.cost),
      addOns,
      combo,
      lineSubtotal: Number(lineSubtotal.toFixed(2)),
      lineTax: Number(lineTax.toFixed(2))
    });
  }

  if (errors.length > 0) {
    return { error: errors };
  }

  const orderId = crypto.randomUUID();
  const createdAt = nowIso();

  for (const line of normalizedItems) {
    const product = db.products.find((p) => p.id === line.productId);
    const before = product.stock;
    product.stock -= line.quantity;
    product.updatedAt = createdAt;

    db.stockHistory.push({
      id: crypto.randomUUID(),
      productId: product.id,
      before,
      after: product.stock,
      delta: -line.quantity,
      reason: 'ORDER_CONFIRMED',
      referenceId: orderId,
      changedBy: user.id,
      changedAt: createdAt
    });
  }

  const order = {
    id: orderId,
    userId: user.id,
    items: normalizedItems,
    subtotal: Number(subtotal.toFixed(2)),
    taxTotal: Number(taxTotal.toFixed(2)),
    grandTotal: Number((subtotal + taxTotal).toFixed(2)),
    status: 'CONFIRMED',
    createdAt
  };

  db.orders.push(order);
  db.notifications.push({
    id: crypto.randomUUID(),
    userId: user.id,
    orderId,
    type: 'EMAIL_ORDER_CONFIRMATION',
    message: `Order ${orderId.slice(0, 8)} confirmed for ${user.email}`,
    createdAt
  });

  return { order };
}

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
    });
    res.end();
    return;
  }

  const db = await readDb();

  if (method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, { status: 'ok', timestamp: nowIso() });
    return;
  }

  if (method === 'POST' && pathname === '/api/auth/signup') {
    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      sendError(res, 400, 'INVALID_JSON', 'Request body must be valid JSON.');
      return;
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!name || !email || !password) {
      sendError(res, 400, 'VALIDATION_ERROR', 'name, email, and password are required.');
      return;
    }
    if (!isValidEmail(email)) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Please provide a valid email address.');
      return;
    }
    if (password.length < 6) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Password must be at least 6 characters long.');
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      sendError(res, 400, 'USER_EXISTS', 'An account with this email already exists.');
      return;
    }

    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      role: 'user',
      passwordHash: hashPassword(password),
      createdAt: nowIso()
    };

    db.users.push(user);
    await writeDb(db);

    const token = issueJwt({ sub: user.id, role: user.role, email: user.email });
    sendJson(res, 201, {
      message: 'User registered successfully.',
      user: sanitizeUser(user),
      token
    });
    return;
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      sendError(res, 400, 'INVALID_JSON', 'Request body must be valid JSON.');
      return;
    }

    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      return;
    }

    const token = issueJwt({ sub: user.id, role: user.role, email: user.email });
    sendJson(res, 200, {
      message: 'Login successful.',
      user: sanitizeUser(user),
      token
    });
    return;
  }

  if (method === 'GET' && pathname === '/api/me') {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }
    sendJson(res, 200, { user: sanitizeUser(user) });
    return;
  }

  if (method === 'POST' && pathname === '/api/categories') {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }
    if (!requireAdmin(user, res)) {
      return;
    }
    if (!requireApiKey(req, res)) {
      return;
    }

    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      sendError(res, 400, 'INVALID_JSON', 'Request body must be valid JSON.');
      return;
    }

    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const logo = String(body.logo || '').trim();

    if (!name) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Category name is required.');
      return;
    }

    const category = {
      id: crypto.randomUUID(),
      name,
      description,
      logo,
      createdAt: nowIso(),
      updatedAt: nowIso()
    };

    db.categories.push(category);
    await writeDb(db);
    sendJson(res, 201, { category });
    return;
  }

  if (method === 'POST' && pathname === '/api/products') {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }
    if (!requireAdmin(user, res)) {
      return;
    }
    if (!requireApiKey(req, res)) {
      return;
    }

    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      sendError(res, 400, 'INVALID_JSON', 'Request body must be valid JSON.');
      return;
    }

    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const imageUrl = String(body.imageUrl || '').trim();
    const categoryId = String(body.categoryId || '').trim();
    const cost = Number(body.cost);
    const taxPercent = Number(body.taxPercent ?? 0);
    const stock = Number.parseInt(body.stock, 10);

    if (!title || !categoryId || Number.isNaN(cost) || Number.isNaN(taxPercent) || Number.isNaN(stock)) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'title, categoryId, cost, taxPercent, and stock are required with valid values.'
      );
      return;
    }

    const category = db.categories.find((c) => c.id === categoryId);
    if (!category) {
      sendError(res, 404, 'CATEGORY_NOT_FOUND', 'Category does not exist.');
      return;
    }

    const product = {
      id: crypto.randomUUID(),
      title,
      description,
      imageUrl,
      categoryId,
      cost,
      taxPercent,
      stock,
      addOns: Array.isArray(body.addOns) ? body.addOns : [],
      comboOptions: Array.isArray(body.comboOptions) ? body.comboOptions : [],
      createdAt: nowIso(),
      updatedAt: nowIso()
    };

    db.products.push(product);
    db.stockHistory.push({
      id: crypto.randomUUID(),
      productId: product.id,
      before: 0,
      after: stock,
      delta: stock,
      reason: 'PRODUCT_CREATED',
      referenceId: null,
      changedBy: user.id,
      changedAt: nowIso()
    });

    await writeDb(db);
    sendJson(res, 201, { product: withCategoryInfo(product, db.categories) });
    return;
  }

  const stockMatch = pathname.match(/^\/api\/products\/([^/]+)\/stock$/);
  if (method === 'PUT' && stockMatch) {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }
    if (!requireAdmin(user, res)) {
      return;
    }
    if (!requireApiKey(req, res)) {
      return;
    }

    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      sendError(res, 400, 'INVALID_JSON', 'Request body must be valid JSON.');
      return;
    }

    const productId = stockMatch[1];
    const nextStock = Number.parseInt(body.newStockQuantity, 10);
    const reason = String(body.reason || 'MANUAL_UPDATE').trim();

    if (!Number.isInteger(nextStock) || nextStock < 0) {
      sendError(res, 400, 'VALIDATION_ERROR', 'newStockQuantity must be a non-negative integer.');
      return;
    }

    const product = db.products.find((p) => p.id === productId);
    if (!product) {
      sendError(res, 404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      return;
    }

    const before = product.stock;
    product.stock = nextStock;
    product.updatedAt = nowIso();

    db.stockHistory.push({
      id: crypto.randomUUID(),
      productId,
      before,
      after: nextStock,
      delta: nextStock - before,
      reason,
      referenceId: null,
      changedBy: user.id,
      changedAt: nowIso()
    });

    await writeDb(db);
    sendJson(res, 200, {
      message: 'Stock updated successfully.',
      product: withCategoryInfo(product, db.categories)
    });
    return;
  }

  if (method === 'GET' && pathname === '/api/products/search') {
    const q = normalizeText(searchParams.get('q'));
    const scored = db.products
      .map((product) => {
        const category = db.categories.find((c) => c.id === product.categoryId);
        const categoryName = category?.name || '';
        const score = q
          ? Math.max(
              fuzzyScore(q, product.title),
              fuzzyScore(q, categoryName),
              fuzzyScore(q, `${product.title} ${categoryName}`)
            )
          : 1;

        return {
          ...product,
          __searchScore: score
        };
      })
      .filter((product) => !q || product.__searchScore >= 0.45)
      .sort((a, b) => {
        if (b.__searchScore !== a.__searchScore) {
          return b.__searchScore - a.__searchScore;
        }
        return a.title.localeCompare(b.title);
      });

    const enriched = scored.map((p) => {
      const { __searchScore, ...rest } = p;
      return withCategoryInfo(rest, db.categories);
    });
    const result = paginate(enriched, searchParams.get('page'), searchParams.get('pageSize'));

    sendJson(res, 200, {
      query: q,
      ...result
    });
    return;
  }

  const categoryProductsMatch = pathname.match(/^\/api\/categories\/([^/]+)\/products$/);
  if (method === 'GET' && categoryProductsMatch) {
    const categoryId = categoryProductsMatch[1];
    const category = db.categories.find((c) => c.id === categoryId);
    if (!category) {
      sendError(res, 404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      return;
    }

    const products = db.products
      .filter((p) => p.categoryId === categoryId)
      .map((p) => withCategoryInfo(p, db.categories));

    const result = paginate(products, searchParams.get('page'), searchParams.get('pageSize'));

    sendJson(res, 200, {
      category,
      ...result
    });
    return;
  }

  if (method === 'GET' && pathname === '/api/products') {
    const categoryId = searchParams.get('categoryId');

    let products = db.products;
    if (categoryId) {
      products = products.filter((p) => p.categoryId === categoryId);
    }

    const enriched = products.map((p) => withCategoryInfo(p, db.categories));
    const result = paginate(enriched, searchParams.get('page'), searchParams.get('pageSize'));

    sendJson(res, 200, result);
    return;
  }

  if (method === 'GET' && pathname === '/api/categories') {
    sendJson(res, 200, { categories: db.categories });
    return;
  }

  if (method === 'POST' && pathname === '/api/orders') {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }

    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      sendError(res, 400, 'INVALID_JSON', 'Request body must be valid JSON.');
      return;
    }

    const result = buildOrder(db, user, body.items);
    if (result.error) {
      sendError(res, 400, 'INSUFFICIENT_STOCK', 'Order could not be created.', { issues: result.error });
      return;
    }

    await writeDb(db);
    sendJson(res, 201, {
      message: 'Order placed successfully. Email notification queued.',
      order: result.order
    });
    return;
  }

  if (method === 'GET' && pathname === '/api/orders/history') {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }

    const orders = db.orders
      .filter((o) => o.userId === user.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    sendJson(res, 200, { orders });
    return;
  }

  const reorderMatch = pathname.match(/^\/api\/orders\/([^/]+)\/reorder$/);
  if (method === 'POST' && reorderMatch) {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }

    const prevOrder = db.orders.find((o) => o.id === reorderMatch[1] && o.userId === user.id);
    if (!prevOrder) {
      sendError(res, 404, 'ORDER_NOT_FOUND', 'Order not found in user history.');
      return;
    }

    const items = prevOrder.items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      addOns: i.addOns,
      combo: i.combo
    }));

    const result = buildOrder(db, user, items);
    if (result.error) {
      sendError(res, 400, 'INSUFFICIENT_STOCK', 'Reorder failed.', { issues: result.error });
      return;
    }

    await writeDb(db);
    sendJson(res, 201, {
      message: 'Reorder placed successfully.',
      order: result.order
    });
    return;
  }

  if (method === 'GET' && pathname === '/api/stock-history') {
    const user = await resolveAuthUser(req, db, res);
    if (!user) {
      return;
    }
    if (!requireAdmin(user, res)) {
      return;
    }

    const history = db.stockHistory
      .slice()
      .sort((a, b) => (a.changedAt < b.changedAt ? 1 : -1));

    sendJson(res, 200, { history });
    return;
  }

  sendError(res, 404, 'ENDPOINT_NOT_FOUND', 'Requested API endpoint was not found.');
}

async function handleStatic(req, res, url) {
  const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  const requestedPath = path.normalize(path.join(UI_DIST_DIR, pathname));

  if (!requestedPath.startsWith(UI_DIST_DIR)) {
    sendError(res, 403, 'FORBIDDEN', 'Access denied.');
    return;
  }

  try {
    const ext = path.extname(requestedPath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const content = await readFile(requestedPath);
    res.writeHead(200, { 'Content-Type': mime });
    res.end(content);
    return;
  } catch {
    if (!path.extname(pathname)) {
      try {
        const indexPath = path.join(UI_DIST_DIR, 'index.html');
        const content = await readFile(indexPath);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
        return;
      } catch {
        const message = `<!doctype html><html><body style=\"font-family:sans-serif;padding:24px\"><h1>UI build not found</h1><p>Run <code>npm run dev</code> for Vite development or <code>npm run build:ui</code> before <code>npm start</code>.</p></body></html>`;
        res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(message);
        return;
      }
    }
    sendError(res, 404, 'NOT_FOUND', 'File not found.');
  }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || 'localhost';
      const url = new URL(req.url || '/', `http://${host}`);

      if (url.pathname.startsWith('/api/')) {
        await handleApi(req, res, url);
      } else {
        await handleStatic(req, res, url);
      }
    } catch (error) {
      console.error('Server error:', error);
      sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'Unexpected server error.');
    }
  });
}

export function startServer(port = PORT) {
  const server = createServer();
  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`Server running at http://localhost:${port}`);
      resolve(server);
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
