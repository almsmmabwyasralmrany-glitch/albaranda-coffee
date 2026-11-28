import { int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const categories = mysqlTable("categories", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  nameAr: varchar("nameAr", { length: 160 }).notNull(),
  nameEn: varchar("nameEn", { length: 160 }).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  isActive: int("isActive").default(1).notNull(),
});

export const productSizes = mysqlTable("product_sizes", {
  id: int("id").autoincrement().primaryKey(),
  nameAr: varchar("nameAr", { length: 120 }).notNull(),
  nameEn: varchar("nameEn", { length: 120 }).notNull(),
  priceDelta: int("priceDelta").default(0).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  isActive: int("isActive").default(1).notNull(),
});

export const productExtras = mysqlTable("product_extras", {
  id: int("id").autoincrement().primaryKey(),
  nameAr: varchar("nameAr", { length: 120 }).notNull(),
  nameEn: varchar("nameEn", { length: 120 }).notNull(),
  price: int("price").default(0).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  isActive: int("isActive").default(1).notNull(),
});

export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  nameAr: varchar("nameAr", { length: 255 }).notNull(),
  nameEn: varchar("nameEn", { length: 255 }).notNull(),
  descriptionAr: text("descriptionAr"),
  descriptionEn: text("descriptionEn"),
  shortDescriptionAr: text("shortDescriptionAr"),
  shortDescriptionEn: text("shortDescriptionEn"),
  fullDescriptionAr: text("fullDescriptionAr"),
  fullDescriptionEn: text("fullDescriptionEn"),
  category: varchar("category", { length: 80 }).notNull(),
  categoryId: int("categoryId").references(() => categories.id, { onDelete: "set null" }),
  price: int("price").notNull(),
  imageUrl: text("imageUrl"),
  isAvailable: int("isAvailable").default(1).notNull(),
  isPublished: int("isPublished").default(1).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  sizesJson: text("sizesJson"),
  extrasJson: text("extrasJson"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const orders = mysqlTable("orders", {
  id: varchar("id", { length: 40 }).primaryKey(),
  userId: int("userId").references(() => users.id, { onDelete: "set null" }),
  customerName: varchar("customerName", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  fulfillment: varchar("fulfillment", { length: 80 }).notNull(),
  notes: text("notes"),
  total: int("total").notNull(),
  status: mysqlEnum("status", ["new", "reviewing", "preparing", "ready", "completed", "cancelled"]).default("new").notNull(),
  idempotencyKey: varchar("idempotencyKey", { length: 80 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ idempotencyUnique: uniqueIndex("orders_idempotency_unique").on(table.idempotencyKey) }));

export const orderStatusHistory = mysqlTable("order_status_history", {
  id: int("id").autoincrement().primaryKey(),
  orderId: varchar("orderId", { length: 40 }).notNull().references(() => orders.id, { onDelete: "cascade" }),
  previousStatus: varchar("previousStatus", { length: 40 }),
  nextStatus: varchar("nextStatus", { length: 40 }).notNull(),
  changedByUserId: int("changedByUserId").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const orderItems = mysqlTable("order_items", {
  id: int("id").autoincrement().primaryKey(),
  orderId: varchar("orderId", { length: 40 }).notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: int("productId").references(() => products.id, { onDelete: "set null" }),
  productName: varchar("productName", { length: 255 }).notNull(),
  size: varchar("size", { length: 80 }).notNull(),
  extras: text("extras"),
  quantity: int("quantity").notNull(),
  unitPrice: int("unitPrice").notNull(),
});

export const bookings = mysqlTable("bookings", {
  id: varchar("id", { length: 40 }).primaryKey(),
  userId: int("userId").references(() => users.id, { onDelete: "set null" }),
  customerName: varchar("customerName", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  visitDate: varchar("visitDate", { length: 20 }).notNull(),
  visitTime: varchar("visitTime", { length: 10 }).notNull(),
  guests: int("guests").notNull(),
  seating: varchar("seating", { length: 80 }).notNull(),
  notes: text("notes"),
  status: mysqlEnum("status", ["new", "confirmed", "completed", "cancelled", "no_show"]).default("new").notNull(),
  idempotencyKey: varchar("idempotencyKey", { length: 80 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  idempotencyUnique: uniqueIndex("bookings_idempotency_unique").on(table.idempotencyKey),
  slotUnique: uniqueIndex("bookings_phone_slot_unique").on(table.phone, table.visitDate, table.visitTime),
}));

export const bookingStatusHistory = mysqlTable("booking_status_history", {
  id: int("id").autoincrement().primaryKey(),
  bookingId: varchar("bookingId", { length: 40 }).notNull().references(() => bookings.id, { onDelete: "cascade" }),
  previousStatus: varchar("previousStatus", { length: 40 }),
  nextStatus: varchar("nextStatus", { length: 40 }).notNull(),
  changedByUserId: int("changedByUserId").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const businessHours = mysqlTable("business_hours", {
  id: int("id").autoincrement().primaryKey(),
  dayOfWeek: int("dayOfWeek").notNull().unique(),
  openTime: varchar("openTime", { length: 5 }),
  closeTime: varchar("closeTime", { length: 5 }),
  isOpen: int("isOpen").default(1).notNull(),
});

export const siteSettings = mysqlTable("site_settings", {
  id: int("id").autoincrement().primaryKey(),
  settingKey: varchar("settingKey", { length: 120 }).notNull().unique(),
  valueAr: text("valueAr"),
  valueEn: text("valueEn"),
  value: text("value"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const mediaAssets = mysqlTable("media_assets", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  url: text("url").notNull(),
  storageKey: text("storageKey"),
  mimeType: varchar("mimeType", { length: 120 }).notNull(),
  sizeBytes: int("sizeBytes").notNull(),
  altAr: text("altAr"),
  altEn: text("altEn"),
  usageSection: varchar("usageSection", { length: 120 }),
  productId: int("productId").references(() => products.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
