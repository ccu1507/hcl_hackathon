import './env.js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const DB_FILE = process.env.DB_FILE || path.join(ROOT_DIR, 'data', 'db.json');
const MONGODB_URI = process.env.MONGODB_URI || '';
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'ecommerce_informal';
const COLLECTIONS = ['users', 'categories', 'products', 'stockHistory', 'orders', 'notifications'];
let mongoClientPromise;
let mongoReadyPromise;

export const defaultDb = () => ({
  users: [],
  categories: [],
  products: [],
  stockHistory: [],
  orders: [],
  notifications: []
});

function isMongoEnabled() {
  return Boolean(MONGODB_URI);
}

async function getMongoDb() {
  if (!isMongoEnabled()) {
    return null;
  }

  if (!mongoClientPromise) {
    mongoClientPromise = MongoClient.connect(MONGODB_URI);
  }

  const client = await mongoClientPromise;
  return client.db(MONGODB_DB_NAME);
}

export async function ensureDb() {
  if (isMongoEnabled()) {
    if (!mongoReadyPromise) {
      mongoReadyPromise = (async () => {
        const db = await getMongoDb();
        for (const name of COLLECTIONS) {
          await db.collection(name).createIndex({ id: 1 });
        }
      })();
    }
    await mongoReadyPromise;
    return;
  }

  const dir = path.dirname(DB_FILE);
  await mkdir(dir, { recursive: true });
  try {
    await readFile(DB_FILE, 'utf8');
  } catch {
    await writeFile(DB_FILE, JSON.stringify(defaultDb(), null, 2), 'utf8');
  }
}

export async function readDb() {
  if (isMongoEnabled()) {
    await ensureDb();
    const db = await getMongoDb();
    const output = defaultDb();

    for (const name of COLLECTIONS) {
      output[name] = await db.collection(name).find({}, { projection: { _id: 0 } }).toArray();
    }

    return output;
  }

  await ensureDb();
  const raw = await readFile(DB_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return { ...defaultDb(), ...parsed };
  } catch {
    const fallback = defaultDb();
    await writeDb(fallback);
    return fallback;
  }
}

export async function writeDb(db) {
  if (isMongoEnabled()) {
    await ensureDb();
    const mongoDb = await getMongoDb();
    const source = { ...defaultDb(), ...(db || {}) };

    for (const name of COLLECTIONS) {
      const collection = mongoDb.collection(name);
      const docs = Array.isArray(source[name]) ? source[name] : [];
      await collection.deleteMany({});
      if (docs.length > 0) {
        await collection.insertMany(docs);
      }
    }

    return;
  }

  await ensureDb();
  await writeFile(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function getDbPath() {
  if (isMongoEnabled()) {
    return `${MONGODB_URI} (${MONGODB_DB_NAME})`;
  }
  return DB_FILE;
}

export async function closeDb() {
  if (!mongoClientPromise) {
    return;
  }

  try {
    const client = await mongoClientPromise;
    await client.close();
  } finally {
    mongoClientPromise = null;
    mongoReadyPromise = null;
  }
}
