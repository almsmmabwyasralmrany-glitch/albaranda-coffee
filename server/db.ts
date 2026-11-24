import { and, desc, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { bookings, InsertUser, orderItems, orders, products, users } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { randomUUID } from "node:crypto";

let _db: ReturnType<typeof drizzle> | null = null;

const DB_RETRY_DELAYS_MS = [250, 500, 1000];

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const value = error as { code?: unknown; cause?: unknown };
  if (typeof value.code === "string") return value.code;
  return errorCode(value.cause);
}

export function isTransientDatabaseError(error: unknown): boolean {
  const code = errorCode(error);
  return code === "ETIMEDOUT" || code === "ECONNRESET" || code === "ECONNREFUSED" || code === "PROTOCOL_CONNECTION_LOST" || code === "ER_CON_COUNT_ERROR";
}

export async function withDatabaseRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= DB_RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientDatabaseError(error) || attempt === DB_RETRY_DELAYS_MS.length) throw error;
      await new Promise(resolve => setTimeout(resolve, DB_RETRY_DELAYS_MS[attempt]));
    }
  }
  throw lastError;
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = drizzle(process.env.DATABASE_URL); }
    catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) { values[field] = user[field] ?? null; updateSet[field] = user[field] ?? null; }
  }
  values.lastSignedIn = user.lastSignedIn ?? new Date();
  updateSet.lastSignedIn = values.lastSignedIn;
  const normalizedEmail = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
  const isConfiguredAdmin = user.openId === ENV.ownerOpenId || (normalizedEmail.length > 0 && normalizedEmail === ENV.adminEmail);
  if (user.role !== undefined || isConfiguredAdmin) {
    values.role = isConfiguredAdmin ? "admin" : user.role ?? "user";
    updateSet.role = values.role;
  }
  await withDatabaseRetry(() => db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet }));
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await withDatabaseRetry(() => db.select().from(users).where(eq(users.openId, openId)).limit(1));
  return rows[0];
}

export async function listAvailableProducts() {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.select().from(products).where(and(eq(products.isAvailable, 1), eq(products.isPublished, 1))).orderBy(products.sortOrder, products.id);
}

type OrderInput = {
  userId?: number;
  idempotencyKey?: string;
  customerName: string;
  phone: string;
  fulfillment: string;
  notes?: string;
  total: number;
  items: Array<{ productId: number; productName: string; size: string; extras?: string; quantity: number; unitPrice: number }>;
};

export async function createOrder(input: OrderInput) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  if (input.idempotencyKey) {
    const existing = await db.select({ id: orders.id, createdAt: orders.createdAt }).from(orders).where(eq(orders.idempotencyKey, input.idempotencyKey)).limit(1);
    if (existing[0]) return { id: existing[0].id, createdAt: existing[0].createdAt };
  }
  const productIds = Array.from(new Set(input.items.map(item => item.productId)));
  const rows = await db.select().from(products).where(inArray(products.id, productIds));
  const byId = new Map(rows.map(product => [product.id, product]));
  if (rows.length !== productIds.length || rows.some(product => !product.isAvailable)) throw new Error("One or more selected products are unavailable");
  const expectedTotal = input.items.reduce((sum, item) => sum + (byId.get(item.productId)?.price ?? 0) * item.quantity, 0);
  if (expectedTotal !== input.total) throw new Error("Order total is invalid");
  const id = `ORD-${randomUUID().replaceAll("-", "").slice(0, 24).toUpperCase()}`;
  await db.transaction(async tx => {
    await tx.insert(orders).values({ id, userId: input.userId, idempotencyKey: input.idempotencyKey ?? null, customerName: input.customerName, phone: input.phone, fulfillment: input.fulfillment, notes: input.notes ?? null, total: expectedTotal });
    await tx.insert(orderItems).values(input.items.map(item => ({ orderId: id, productId: item.productId, productName: byId.get(item.productId)?.nameAr ?? item.productName, size: item.size, extras: item.extras ?? null, quantity: item.quantity, unitPrice: byId.get(item.productId)?.price ?? item.unitPrice })));
  });
  return { id, createdAt: new Date().toISOString() };
}

type BookingInput = { userId?: number; idempotencyKey?: string; customerName: string; phone: string; visitDate: string; visitTime: string; guests: number; seating: string; notes?: string };
export async function createBooking(input: BookingInput) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  if (input.idempotencyKey) {
    const existing = await db.select({ id: bookings.id, createdAt: bookings.createdAt }).from(bookings).where(eq(bookings.idempotencyKey, input.idempotencyKey)).limit(1);
    if (existing[0]) return { id: existing[0].id, createdAt: existing[0].createdAt };
  }
  const duplicate = await db.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.phone, input.phone), eq(bookings.visitDate, input.visitDate), eq(bookings.visitTime, input.visitTime))).limit(1);
  if (duplicate[0]) throw new Error("A booking already exists for this phone and time");
  const id = `BKG-${randomUUID().replaceAll("-", "").slice(0, 24).toUpperCase()}`;
  await db.insert(bookings).values({ id, userId: input.userId, idempotencyKey: input.idempotencyKey ?? null, customerName: input.customerName, phone: input.phone, visitDate: input.visitDate, visitTime: input.visitTime, guests: input.guests, seating: input.seating, notes: input.notes ?? null });
  return { id, createdAt: new Date().toISOString() };
}

export async function getUserHistory(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const [userOrders, userBookings] = await Promise.all([
    db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)),
    db.select().from(bookings).where(eq(bookings.userId, userId)).orderBy(desc(bookings.createdAt)),
  ]);
  return { orders: userOrders, bookings: userBookings };
}
