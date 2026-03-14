# Feature and Route Coverage Checklist

## Authentication and RBAC
- [x] `POST /api/auth/signup` (public)
- [x] `POST /api/auth/login` (public)
- [x] JWT token required for protected endpoints
- [x] Role check (`admin`) for admin operations
- [x] API key header required for admin inventory endpoints

## Product and Category Management
- [x] `POST /api/categories` (admin + JWT + API key)
- [x] `POST /api/products` (admin + JWT + API key)
- [x] `PUT /api/products/:id/stock` (admin + JWT + API key)
- [x] Stock history ledger is recorded for product create, stock updates, and order deductions

## Product Discovery and UX
- [x] `GET /api/products?page=...&pageSize=...`
- [x] `GET /api/categories/:id/products?page=...&pageSize=...`
- [x] `GET /api/products/search?q=...` with typo-tolerant fuzzy scoring
- [x] Breadcrumb in frontend catalog flow
- [x] Category-based product listing in frontend
- [x] Load-more pagination in frontend product list

## Selling Perspective UX
- [x] Add-ons flow per product
- [x] Combo options flow per product
- [x] Cart with remove and total calculation
- [x] Place order endpoint and frontend integration

## Post Purchase and History
- [x] `GET /api/orders/history`
- [x] `POST /api/orders/:id/reorder`
- [x] Add past order items back to cart from order history page
- [x] Simulated email notification entry on order confirmation (`notifications` collection)

## Frontend Routing (React + Vite)
- [x] `/login` (public-only)
- [x] `/signup` (public-only)
- [x] `/app` (authenticated)
- [x] `/orders` (authenticated)
- [x] `/admin` (authenticated + admin only)

## Runtime Verification
- [x] `npm run build:ui` passes
- [x] `npm test` passes (7 tests)
