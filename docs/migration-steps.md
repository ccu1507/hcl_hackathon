# DB Migration Steps (MongoDB)

## 1. Initialize
1. Ensure Node.js 20+ is installed.
1. Copy env config: `cp .env.example .env`.
1. Set `API_KEY`, `JWT_SECRET`, `MONGODB_URI`, and `MONGODB_DB_NAME`.

## 2. Seed Initial Data
1. Run: `npm run seed`
1. This seeds MongoDB collections:
- `users`
- `categories`
- `products`
- `stockHistory`
- `orders`
- `notifications`

## 3. Verify Data
1. Open your MongoDB dashboard.
1. Check the DB name and confirm the collections above exist.

## 4. Reset / Re-migrate
1. Drop target collections (or DB) from MongoDB dashboard.
1. Run `npm run seed` again.

## 5. Runtime Updates
1. API mutations (`/api/products`, `/api/categories`, `/api/products/{id}/stock`, `/api/orders`) update MongoDB.
1. Stock changes are appended to `stockHistory` for audit trail.
