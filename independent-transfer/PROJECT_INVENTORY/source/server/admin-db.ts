import { and, asc, count, desc, eq, gte, like, lte, or, sql } from "drizzle-orm";
import {
  bookingStatusHistory,
  bookings,
  businessHours,
  categories,
  mediaAssets,
  orderItems,
  orderStatusHistory,
  orders,
  productExtras,
  productSizes,
  products,
  siteSettings,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";

const requireDb = async () => {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db;
};

export async function getAdminDashboard() {
  const db = await requireDb();
  const [[orderCount], [bookingCount], [userCount], [productCount], [newOrders], [upcomingBookings]] = await Promise.all([
    db.select({ value: count() }).from(orders),
    db.select({ value: count() }).from(bookings),
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(products),
    db.select({ value: count() }).from(orders).where(eq(orders.status, "new")),
    db.select({ value: count() }).from(bookings).where(and(eq(bookings.status, "new"), sql`${bookings.visitDate} >= CURRENT_DATE`)),
  ]);
  return {
    orderCount: Number(orderCount?.value ?? 0), bookingCount: Number(bookingCount?.value ?? 0), userCount: Number(userCount?.value ?? 0),
    productCount: Number(productCount?.value ?? 0), newOrders: Number(newOrders?.value ?? 0), upcomingBookings: Number(upcomingBookings?.value ?? 0),
  };
}

function searchTerm(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? `%${trimmed}%` : undefined;
}

export async function listAdminOrders(filters?: { search?: string; status?: string; from?: string; to?: string }) {
  const db = await requireDb();
  const term = searchTerm(filters?.search);
  const conditions = [
    term ? or(like(orders.id, term), like(orders.customerName, term), like(orders.phone, term)) : undefined,
    filters?.status ? eq(orders.status, filters.status as typeof orders.status.enumValues[number]) : undefined,
    filters?.from ? gte(orders.createdAt, new Date(`${filters.from}T00:00:00`)) : undefined,
    filters?.to ? lte(orders.createdAt, new Date(`${filters.to}T23:59:59`)) : undefined,
  ].filter(Boolean) as any[];
  const rows = await db.select().from(orders).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(orders.createdAt));
  const items = rows.length ? await db.select().from(orderItems).where(sql`${orderItems.orderId} IN (${sql.join(rows.map(row => sql`${row.id}`), sql`, `)})`) : [];
  return rows.map(order => ({ ...order, items: items.filter(item => item.orderId === order.id) }));
}

export async function getAdminOrder(id: string) {
  const db = await requireDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return undefined;
  const [items, history] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(orderStatusHistory).where(eq(orderStatusHistory.orderId, id)).orderBy(desc(orderStatusHistory.createdAt)),
  ]);
  return { ...order, items, history };
}

export async function updateAdminOrderStatus(id: string, status: "new" | "reviewing" | "preparing" | "ready" | "completed" | "cancelled", changedByUserId: number) {
  const db = await requireDb();
  const [current] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, id)).limit(1);
  if (!current) throw new Error("Order not found");
  if (current.status !== status) {
    await db.transaction(async tx => {
      await tx.update(orders).set({ status }).where(eq(orders.id, id));
      await tx.insert(orderStatusHistory).values({ orderId: id, previousStatus: current.status, nextStatus: status, changedByUserId });
    });
  }
  return getAdminOrder(id);
}

export async function listAdminBookings(filters?: { search?: string; status?: string; from?: string; to?: string }) {
  const db = await requireDb();
  const term = searchTerm(filters?.search);
  const conditions = [
    term ? or(like(bookings.id, term), like(bookings.customerName, term), like(bookings.phone, term)) : undefined,
    filters?.status ? eq(bookings.status, filters.status as typeof bookings.status.enumValues[number]) : undefined,
    filters?.from ? gte(bookings.visitDate, filters.from) : undefined,
    filters?.to ? lte(bookings.visitDate, filters.to) : undefined,
  ].filter(Boolean) as any[];
  return db.select().from(bookings).where(conditions.length ? and(...conditions) : undefined).orderBy(asc(bookings.visitDate), asc(bookings.visitTime));
}

export async function getAdminBooking(id: string) {
  const db = await requireDb();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!booking) return undefined;
  const history = await db.select().from(bookingStatusHistory).where(eq(bookingStatusHistory.bookingId, id)).orderBy(desc(bookingStatusHistory.createdAt));
  return { ...booking, history };
}

export async function updateAdminBooking(id: string, input: { customerName: string; phone: string; visitDate: string; visitTime: string; guests: number; seating: string; notes?: string }) {
  const db = await requireDb();
  await db.update(bookings).set({ ...input, notes: input.notes ?? null }).where(eq(bookings.id, id));
  return getAdminBooking(id);
}

export async function updateAdminBookingStatus(id: string, status: "new" | "confirmed" | "completed" | "cancelled" | "no_show", changedByUserId: number) {
  const db = await requireDb();
  const [current] = await db.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!current) throw new Error("Booking not found");
  if (current.status !== status) {
    await db.transaction(async tx => {
      await tx.update(bookings).set({ status }).where(eq(bookings.id, id));
      await tx.insert(bookingStatusHistory).values({ bookingId: id, previousStatus: current.status, nextStatus: status, changedByUserId });
    });
  }
  return getAdminBooking(id);
}

export async function listAdminProducts() {
  const db = await requireDb();
  return db.select().from(products).orderBy(asc(products.sortOrder), asc(products.category), asc(products.id));
}

export async function saveAdminProduct(input: {
  id?: number; slug: string; nameAr: string; nameEn: string; descriptionAr?: string; descriptionEn?: string;
  shortDescriptionAr?: string; shortDescriptionEn?: string; fullDescriptionAr?: string; fullDescriptionEn?: string;
  category: string; categoryId?: number; price: number; imageUrl?: string; isAvailable: boolean; isPublished: boolean;
  sortOrder: number; sizesJson?: string; extrasJson?: string;
}) {
  const db = await requireDb();
  const values = {
    slug: input.slug, nameAr: input.nameAr, nameEn: input.nameEn,
    descriptionAr: input.descriptionAr ?? null, descriptionEn: input.descriptionEn ?? null,
    shortDescriptionAr: input.shortDescriptionAr ?? null, shortDescriptionEn: input.shortDescriptionEn ?? null,
    fullDescriptionAr: input.fullDescriptionAr ?? null, fullDescriptionEn: input.fullDescriptionEn ?? null,
    category: input.category, categoryId: input.categoryId ?? null, price: input.price, imageUrl: input.imageUrl || null,
    isAvailable: input.isAvailable ? 1 : 0, isPublished: input.isPublished ? 1 : 0, sortOrder: input.sortOrder,
    sizesJson: input.sizesJson || null, extrasJson: input.extrasJson || null,
  };
  if (input.id) await db.update(products).set(values).where(eq(products.id, input.id));
  else await db.insert(products).values(values);
  return db.select().from(products).where(input.id ? eq(products.id, input.id) : eq(products.slug, input.slug)).limit(1).then(rows => rows[0]);
}

export async function deleteAdminProduct(id: number) {
  const db = await requireDb();
  await db.update(products).set({ isAvailable: 0, isPublished: 0 }).where(eq(products.id, id));
  return { success: true } as const;
}

export async function restoreAdminProduct(id: number) {
  const db = await requireDb();
  await db.update(products).set({ isAvailable: 1, isPublished: 1 }).where(eq(products.id, id));
  return { success: true } as const;
}

export async function listAdminCatalogSettings() {
  const db = await requireDb();
  const [categoryRows, sizeRows, extraRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)),
    db.select().from(productSizes).orderBy(asc(productSizes.sortOrder), asc(productSizes.id)),
    db.select().from(productExtras).orderBy(asc(productExtras.sortOrder), asc(productExtras.id)),
  ]);
  return { categories: categoryRows, sizes: sizeRows, extras: extraRows };
}

export async function saveAdminCategory(input: { id?: number; slug: string; nameAr: string; nameEn: string; sortOrder: number; isActive: boolean }) {
  const db = await requireDb(); const values = { slug: input.slug, nameAr: input.nameAr, nameEn: input.nameEn, sortOrder: input.sortOrder, isActive: input.isActive ? 1 : 0 };
  if (input.id) await db.update(categories).set(values).where(eq(categories.id, input.id)); else await db.insert(categories).values(values); return { success: true } as const;
}
export async function saveAdminSize(input: { id?: number; nameAr: string; nameEn: string; priceDelta: number; sortOrder: number; isActive: boolean }) {
  const db = await requireDb(); const values = { nameAr: input.nameAr, nameEn: input.nameEn, priceDelta: input.priceDelta, sortOrder: input.sortOrder, isActive: input.isActive ? 1 : 0 };
  if (input.id) await db.update(productSizes).set(values).where(eq(productSizes.id, input.id)); else await db.insert(productSizes).values(values); return { success: true } as const;
}
export async function saveAdminExtra(input: { id?: number; nameAr: string; nameEn: string; price: number; sortOrder: number; isActive: boolean }) {
  const db = await requireDb(); const values = { nameAr: input.nameAr, nameEn: input.nameEn, price: input.price, sortOrder: input.sortOrder, isActive: input.isActive ? 1 : 0 };
  if (input.id) await db.update(productExtras).set(values).where(eq(productExtras.id, input.id)); else await db.insert(productExtras).values(values); return { success: true } as const;
}

export async function listAdminUsers() {
  const db = await requireDb();
  const rows = await db.select({ id: users.id, openId: users.openId, name: users.name, email: users.email, role: users.role, isActive: users.isActive, createdAt: users.createdAt, lastSignedIn: users.lastSignedIn }).from(users).orderBy(desc(users.lastSignedIn));
  return Promise.all(rows.map(async user => {
    const [[orderCount], [bookingCount]] = await Promise.all([
      db.select({ value: count() }).from(orders).where(eq(orders.userId, user.id)),
      db.select({ value: count() }).from(bookings).where(eq(bookings.userId, user.id)),
    ]);
    return { ...user, orderCount: Number(orderCount?.value ?? 0), bookingCount: Number(bookingCount?.value ?? 0) };
  }));
}
export async function setAdminUserActive(id: number, isActive: boolean) { const db = await requireDb(); await db.update(users).set({ isActive: isActive ? 1 : 0 }).where(eq(users.id, id)); return { success: true } as const; }

export async function listAdminContent() {
  const db = await requireDb();
  const [settings, media, hours] = await Promise.all([
    db.select().from(siteSettings).orderBy(asc(siteSettings.settingKey)),
    db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)),
    db.select().from(businessHours).orderBy(asc(businessHours.dayOfWeek)),
  ]);
  return { settings, media, hours };
}

export async function saveAdminSetting(input: { settingKey: string; valueAr?: string; valueEn?: string; value?: string }) {
  const db = await requireDb();
  await db.insert(siteSettings).values({ settingKey: input.settingKey, valueAr: input.valueAr ?? null, valueEn: input.valueEn ?? null, value: input.value ?? null }).onDuplicateKeyUpdate({ set: { valueAr: input.valueAr ?? null, valueEn: input.valueEn ?? null, value: input.value ?? null } });
  return { success: true } as const;
}
export async function saveAdminHours(input: { dayOfWeek: number; openTime?: string; closeTime?: string; isOpen: boolean }) {
  const db = await requireDb();
  await db.insert(businessHours).values({ dayOfWeek: input.dayOfWeek, openTime: input.openTime ?? null, closeTime: input.closeTime ?? null, isOpen: input.isOpen ? 1 : 0 }).onDuplicateKeyUpdate({ set: { openTime: input.openTime ?? null, closeTime: input.closeTime ?? null, isOpen: input.isOpen ? 1 : 0 } });
  return { success: true } as const;
}
export async function saveAdminMedia(input: { name: string; url: string; storageKey?: string; mimeType: string; sizeBytes: number; altAr?: string; altEn?: string; usageSection?: string; productId?: number }) {
  const db = await requireDb();
  await db.insert(mediaAssets).values({ name: input.name, url: input.url, storageKey: input.storageKey ?? null, mimeType: input.mimeType, sizeBytes: input.sizeBytes, altAr: input.altAr ?? null, altEn: input.altEn ?? null, usageSection: input.usageSection ?? null, productId: input.productId ?? null });
  return { success: true } as const;
}
export async function updateAdminMedia(input: { id: number; name: string; altAr?: string; altEn?: string; usageSection?: string; productId?: number }) {
  const db = await requireDb();
  await db.update(mediaAssets).set({ name: input.name, altAr: input.altAr ?? null, altEn: input.altEn ?? null, usageSection: input.usageSection ?? null, productId: input.productId ?? null }).where(eq(mediaAssets.id, input.id));
  return { success: true } as const;
}
export async function deleteAdminMedia(id: number) { const db = await requireDb(); await db.delete(mediaAssets).where(eq(mediaAssets.id, id)); return { success: true } as const; }

export async function getPublicSiteConfig() {
  const db = await requireDb();
  const [settings, hours] = await Promise.all([db.select().from(siteSettings), db.select().from(businessHours).orderBy(asc(businessHours.dayOfWeek))]);
  return { settings, hours };
}
