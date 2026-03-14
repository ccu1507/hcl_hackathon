import crypto from 'node:crypto';

import { hashPassword } from '../src/lib/auth.js';
import { writeDb, getDbPath, closeDb } from '../src/lib/db.js';

const now = new Date().toISOString();

const adminId = crypto.randomUUID();
const userId = crypto.randomUUID();

const burgerCategoryId = crypto.randomUUID();
const pizzaCategoryId = crypto.randomUUID();
const drinksCategoryId = crypto.randomUUID();
const breadsCategoryId = crypto.randomUUID();

const product1Id = crypto.randomUUID();
const product2Id = crypto.randomUUID();
const product3Id = crypto.randomUUID();
const product4Id = crypto.randomUUID();

const seedDb = {
  users: [
    {
      id: adminId,
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
      passwordHash: hashPassword('Admin@123'),
      createdAt: now
    },
    {
      id: userId,
      name: 'Regular User',
      email: 'user@example.com',
      role: 'user',
      passwordHash: hashPassword('User@123'),
      createdAt: now
    }
  ],
  categories: [
    {
      id: burgerCategoryId,
      name: 'Burgers',
      description: 'Fast moving burger products',
      logo: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600',
      createdAt: now,
      updatedAt: now
    },
    {
      id: pizzaCategoryId,
      name: 'Pizza',
      description: 'Stone baked pizza collection',
      logo: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600',
      createdAt: now,
      updatedAt: now
    },
    {
      id: drinksCategoryId,
      name: 'Cold Drinks',
      description: 'Refreshing beverages',
      logo: 'https://images.unsplash.com/photo-1629203432180-71e9b3fd3f71?w=600',
      createdAt: now,
      updatedAt: now
    },
    {
      id: breadsCategoryId,
      name: 'Breads',
      description: 'Daily fresh breads',
      logo: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600',
      createdAt: now,
      updatedAt: now
    }
  ],
  products: [
    {
      id: product1Id,
      title: 'Classic Burger',
      description: 'Juicy grilled patty with lettuce and house sauce.',
      imageUrl: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800',
      categoryId: burgerCategoryId,
      cost: 7.5,
      taxPercent: 5,
      stock: 60,
      addOns: [
        { name: 'Extra Cheese', price: 1.2 },
        { name: 'Bacon Strip', price: 1.8 }
      ],
      comboOptions: [{ name: 'Make it a Meal', extraPrice: 3.5 }],
      createdAt: now,
      updatedAt: now
    },
    {
      id: product2Id,
      title: 'Pepperoni Pizza Slice',
      description: 'Thin crust slice loaded with pepperoni and mozzarella.',
      imageUrl: 'https://images.unsplash.com/photo-1548365328-9f547fb0953b?w=800',
      categoryId: pizzaCategoryId,
      cost: 4.25,
      taxPercent: 5,
      stock: 80,
      addOns: [{ name: 'Extra Jalapenos', price: 0.9 }],
      comboOptions: [{ name: 'Slice + Drink Combo', extraPrice: 2.25 }],
      createdAt: now,
      updatedAt: now
    },
    {
      id: product3Id,
      title: 'Cola 500ml',
      description: 'Chilled and fizzy cola.',
      imageUrl: 'https://images.unsplash.com/photo-1600271886742-f049cd5bba3f?w=800',
      categoryId: drinksCategoryId,
      cost: 1.75,
      taxPercent: 5,
      stock: 120,
      addOns: [],
      comboOptions: [],
      createdAt: now,
      updatedAt: now
    },
    {
      id: product4Id,
      title: 'Garlic Bread',
      description: 'Buttery bread with garlic herb topping.',
      imageUrl: 'https://images.unsplash.com/photo-1546549032-9571cd6b27df?w=800',
      categoryId: breadsCategoryId,
      cost: 3.5,
      taxPercent: 5,
      stock: 40,
      addOns: [{ name: 'Cheese Dip', price: 0.8 }],
      comboOptions: [],
      createdAt: now,
      updatedAt: now
    }
  ],
  stockHistory: [
    {
      id: crypto.randomUUID(),
      productId: product1Id,
      before: 0,
      after: 60,
      delta: 60,
      reason: 'SEED_DATA',
      referenceId: null,
      changedBy: adminId,
      changedAt: now
    },
    {
      id: crypto.randomUUID(),
      productId: product2Id,
      before: 0,
      after: 80,
      delta: 80,
      reason: 'SEED_DATA',
      referenceId: null,
      changedBy: adminId,
      changedAt: now
    },
    {
      id: crypto.randomUUID(),
      productId: product3Id,
      before: 0,
      after: 120,
      delta: 120,
      reason: 'SEED_DATA',
      referenceId: null,
      changedBy: adminId,
      changedAt: now
    },
    {
      id: crypto.randomUUID(),
      productId: product4Id,
      before: 0,
      after: 40,
      delta: 40,
      reason: 'SEED_DATA',
      referenceId: null,
      changedBy: adminId,
      changedAt: now
    }
  ],
  orders: [],
  notifications: []
};

try {
  await writeDb(seedDb);
  console.log(`Seeded database at: ${getDbPath()}`);
  console.log('Admin login -> admin@example.com / Admin@123');
  console.log('User login  -> user@example.com / User@123');
  console.log('API key     -> hackathon-api-key');
} finally {
  await closeDb();
}
