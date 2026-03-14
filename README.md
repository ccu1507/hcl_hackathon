# E-commerce Informal Project (Hackathon Ready)

A complete implementation of the provided use-case PDF:
- Secure auth (`signup`, `login`) with JWT
- Role-based access (`user`, `admin`)
- API key protection for admin inventory endpoints
- Product/category management with stock ledger/history
- Search + category browse + pagination APIs
- Single Page App frontend with:
  - crispy homepage
  - lazy image loading + load-more pagination
  - category filtering + breadcrumb
  - combo/add-on selection
  - cart checkout
  - order history + reorder
- Postman collection, CI pipeline, test suite, and migration docs

## Tech Stack
- Backend: Node.js `http` server
- Data layer: MongoDB (`MONGODB_URI`)
- Frontend: Vite + React SPA (`client/`)
- Testing: Node built-in test runner (`node --test`)
- CI: GitHub Actions workflow

## Fast Start (What You Should Do Now)
1. Install Node.js 20+ (you already have Node 25 in this machine).
1. Create `.env` from template:
- `cp .env.example .env`
1. Set your Mongo link in `.env`:
- `MONGODB_URI=...`
- `MONGODB_DB_NAME=ecommerce_informal`
1. Run `npm run seed`.
1. Run `npm run dev`.
1. Open UI at `http://localhost:5173`.
1. Login with:
- Admin: `admin@example.com` / `Admin@123`
- User: `user@example.com` / `User@123`
1. For admin APIs and admin UI forms, keep API key as `hackathon-api-key` (or change in `.env`).

## Vite Commands
- `npm run dev`: starts API (`3000`) + Vite UI (`5173`)
- `npm run dev:api`: starts only backend API server
- `npm run dev:ui`: starts only Vite UI server
- `npm run build:ui`: builds UI to `client/dist`
- `npm run preview:ui`: previews Vite build
- `npm start`: runs backend and serves `client/dist` (build first)

## Required Environment Variables
Use `.env.example` as reference:
- `PORT` default `3000`
- `API_KEY` default `hackathon-api-key`
- `JWT_SECRET` default `change-this-secret`
- `MONGODB_URI` MongoDB connection string
- `MONGODB_DB_NAME` MongoDB database name

## Project Structure
- `src/server.js`: API + static server for Vite build output
- `src/lib/auth.js`: JWT + password hashing
- `src/lib/db.js`: MongoDB data access layer
- `src/lib/http.js`: request/response helpers
- `client/index.html`: SPA shell (Vite entry)
- `client/src/main.jsx`: React entry
- `client/src/App.jsx`: routed app shell
- `client/src/routes/ProtectedRoute.jsx`: auth/role route guards
- `client/src/contexts/`: auth, cart, and toast state
- `client/src/pages/`: Login, Signup, Catalog, Orders, Admin pages
- `client/src/components/`: layout, cart sidebar, product card, customization modal
- `client/src/styles.css`: UX styling
- `vite.config.js`: Vite config + API proxy
- `scripts/dev.js`: starts API and Vite together
- `scripts/seed.js`: initial migration/seed
- `tests/api.test.js`: automated API tests
- `postman/ecommerce-hackathon.postman_collection.json`: Postman validation
- `docs/migration-steps.md`: DB migration/setup steps
- `docs/feature-checklist.md`: requirement-to-feature route mapping
- `.github/workflows/ci.yml`: CI pipeline

## API Endpoints (As Requested)
### Auth
- `POST /api/auth/signup`
- `POST /api/auth/login`

### Admin Inventory
- `POST /api/categories` (Admin + JWT + API key)
- `POST /api/products` (Admin + JWT + API key)
- `PUT /api/products/:id/stock` (Admin + JWT + API key)

### Discovery
- `GET /api/products?page=1&pageSize=10`
- `GET /api/products/search?q=term&page=1&pageSize=10`
- `GET /api/categories/:id/products?page=1&pageSize=10`
- `GET /api/categories`

### User Ordering / History
- `POST /api/orders` (JWT)
- `GET /api/orders/history` (JWT)
- `POST /api/orders/:id/reorder` (JWT)

### Utility
- `GET /api/health`
- `GET /api/me`

## How This Meets Your PDF Requirements
- **JWT implementation**: token issued on login/signup, required for protected routes
- **Role-based model**: admin-only mutations for catalog + stock
- **API key authentication**: enforced for specific admin endpoints
- **NoSQL implementation**: MongoDB collections (`users`, `products`, `categories`, `stockHistory`, `orders`, `notifications`)
- **Stock history/ledger**: every stock change appended with `before/after/delta/reason`
- **Validation + error codes**: structured error payloads with HTTP status handling
- **Pagination + fuzzy search**: `GET /api/products/search` and list APIs
- **UX constraints**: SPA, category-wise listing, breadcrumb, lazy loading, add-ons/combo, order history/reorder, add past-order items to cart
- **Email notification**: simulated notification record on order confirmation

## Testing
Run:
```bash
npm test
```

Covers:
- Health endpoint
- Signup/login
- Protected route access
- Admin category creation with JWT + API key

## Postman Validation Steps
1. Import `postman/ecommerce-hackathon.postman_collection.json`.
1. Set collection variable `baseUrl` to `http://localhost:3000`.
1. Run requests top-to-bottom.
1. Built-in tests verify response codes and save tokens/IDs.

## CI Pipeline
GitHub Actions workflow at `.github/workflows/ci.yml`:
1. Checkout code
1. Setup Node 22
1. Seed DB
1. Run tests

## Cloud Deploy (Quick Guide)
For Render/Railway/Fly/Heroku-style deployment:
1. Push repo to GitHub.
1. Create Node web service.
1. Set env vars (`PORT`, `API_KEY`, `JWT_SECRET`, `MONGODB_URI`, `MONGODB_DB_NAME`).
1. Build command: `npm run build:ui`
1. Start command: `npm start`.

## Notes
- App reads/writes from MongoDB using `MONGODB_URI`.
- Email notification is simulated as persisted notification records.
