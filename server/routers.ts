import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { createBooking, createOrder, getUserHistory, listAvailableProducts } from "./db";
import {
  deleteAdminMedia,
  deleteAdminProduct,
  getAdminBooking,
  getAdminDashboard,
  getAdminOrder,
  getPublicSiteConfig,
  listAdminBookings,
  listAdminCatalogSettings,
  listAdminContent,
  listAdminOrders,
  listAdminProducts,
  listAdminUsers,
  restoreAdminProduct,
  saveAdminCategory,
  saveAdminExtra,
  saveAdminHours,
  saveAdminMedia,
  saveAdminProduct,
  saveAdminSetting,
  saveAdminSize,
  setAdminUserActive,
  updateAdminBooking,
  updateAdminBookingStatus,
  updateAdminMedia,
  updateAdminOrderStatus,
} from "./admin-db";

const phoneInput = z.string().trim().min(7).max(40).transform(value => value.replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit).toString()).replace(/[\s()-]/g, "")).refine(value => /^\+?[0-9]{7,15}$/.test(value), "Invalid phone number");
const orderItemInput = z.object({ productId: z.number().int().positive(), productName: z.string().trim().min(1).max(255), size: z.enum(["صغير", "متوسط", "كبير", "small", "medium", "large"]), extras: z.string().max(500).optional(), quantity: z.number().int().min(1).max(20), unitPrice: z.number().int().min(0).max(100000) });
const orderInput = z.object({ idempotencyKey: z.string().trim().min(16).max(80).optional(), customerName: z.string().trim().min(2).max(160), phone: phoneInput, fulfillment: z.enum(["استلام من الفرع", "تناول داخل المقهى", "توصيل", "Pickup", "Dine-in", "Delivery"]), notes: z.string().max(2000).optional(), total: z.number().int().min(0).max(10000000), items: z.array(orderItemInput).min(1).max(50) });
const bookingInput = z.object({ idempotencyKey: z.string().trim().min(16).max(80).optional(), customerName: z.string().trim().min(2).max(160), phone: phoneInput, visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => value >= new Date().toISOString().slice(0, 10), "Visit date cannot be in the past"), visitTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).refine(value => value >= "07:00" && value <= "23:00", "Booking time must be between 07:00 and 23:00"), guests: z.number().int().min(1).max(20), seating: z.enum(["داخلية", "خارجية", "Indoor", "Outdoor"]), notes: z.string().max(2000).optional() });
const mediaUrl = z.string().max(2000).refine(value => value === "" || value.startsWith("/manus-storage/") || /^https?:\/\//.test(value), "Invalid media URL");
const productAdminInput = z.object({
  id: z.number().int().positive().optional(), slug: z.string().trim().min(1).max(120), nameAr: z.string().trim().min(1).max(255), nameEn: z.string().trim().min(1).max(255),
  descriptionAr: z.string().max(5000).optional(), descriptionEn: z.string().max(5000).optional(), shortDescriptionAr: z.string().max(2000).optional(), shortDescriptionEn: z.string().max(2000).optional(), fullDescriptionAr: z.string().max(10000).optional(), fullDescriptionEn: z.string().max(10000).optional(),
  category: z.string().trim().min(1).max(80), categoryId: z.number().int().positive().optional(), price: z.number().int().min(0).max(100000), imageUrl: mediaUrl.optional(), isAvailable: z.boolean(), isPublished: z.boolean(), sortOrder: z.number().int().min(0).max(10000), sizesJson: z.string().max(5000).optional(), extrasJson: z.string().max(5000).optional(),
});
const categoryInput = z.object({ id: z.number().int().positive().optional(), slug: z.string().trim().min(1).max(120), nameAr: z.string().trim().min(1).max(160), nameEn: z.string().trim().min(1).max(160), sortOrder: z.number().int().min(0).max(10000), isActive: z.boolean() });
const sizeInput = z.object({ id: z.number().int().positive().optional(), nameAr: z.string().trim().min(1).max(120), nameEn: z.string().trim().min(1).max(120), priceDelta: z.number().int().min(-100000).max(100000), sortOrder: z.number().int().min(0).max(10000), isActive: z.boolean() });
const extraInput = z.object({ id: z.number().int().positive().optional(), nameAr: z.string().trim().min(1).max(120), nameEn: z.string().trim().min(1).max(120), price: z.number().int().min(0).max(100000), sortOrder: z.number().int().min(0).max(10000), isActive: z.boolean() });
const adminFilters = z.object({ search: z.string().max(120).optional(), status: z.string().max(40).optional(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).optional();
const orderStatus = z.enum(["new", "reviewing", "preparing", "ready", "completed", "cancelled"]);
const bookingStatus = z.enum(["new", "confirmed", "completed", "cancelled", "no_show"]);

export const appRouter = router({
  system: router({ health: publicProcedure.query(() => ({ ok: true })) }),
  products: router({ list: publicProcedure.query(() => listAvailableProducts()) }),
  site: router({ config: publicProcedure.query(() => getPublicSiteConfig()) }),
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => { const cookieOptions = getSessionCookieOptions(ctx.req); ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 }); return { success: true } as const; }),
  }),
  orders: router({
    create: publicProcedure.input(orderInput).mutation(async ({ ctx, input }) => { try { return await createOrder({ ...input, userId: ctx.user?.id }); } catch (error) { const message = error instanceof Error ? error.message : "Unable to save order"; if (/unavailable|total is invalid|already exists/i.test(message)) throw new TRPCError({ code: "BAD_REQUEST", message }); throw error; } }),
    mine: protectedProcedure.query(({ ctx }) => getUserHistory(ctx.user.id).then(result => result.orders)),
  }),
  bookings: router({
    create: publicProcedure.input(bookingInput).mutation(async ({ ctx, input }) => { try { return await createBooking({ ...input, userId: ctx.user?.id }); } catch (error) { const message = error instanceof Error ? error.message : "Unable to save booking"; if (/already exists|phone and time/i.test(message)) throw new TRPCError({ code: "BAD_REQUEST", message }); throw error; } }),
    mine: protectedProcedure.query(({ ctx }) => getUserHistory(ctx.user.id).then(result => result.bookings)),
  }),
  account: router({ history: protectedProcedure.query(({ ctx }) => getUserHistory(ctx.user.id)) }),
  admin: router({
    dashboard: adminProcedure.query(() => getAdminDashboard()),
    orders: adminProcedure.input(adminFilters).query(({ input }) => listAdminOrders(input)),
    order: adminProcedure.input(z.object({ id: z.string().min(1).max(40) })).query(({ input }) => getAdminOrder(input.id)),
    updateOrderStatus: adminProcedure.input(z.object({ id: z.string().min(1).max(40), status: orderStatus })).mutation(({ input, ctx }) => updateAdminOrderStatus(input.id, input.status, ctx.user.id)),
    bookings: adminProcedure.input(adminFilters).query(({ input }) => listAdminBookings(input)),
    booking: adminProcedure.input(z.object({ id: z.string().min(1).max(40) })).query(({ input }) => getAdminBooking(input.id)),
    updateBooking: adminProcedure.input(z.object({ id: z.string().min(1).max(40), customerName: z.string().trim().min(2).max(160), phone: phoneInput, visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), visitTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), guests: z.number().int().min(1).max(20), seating: z.string().trim().min(1).max(80), notes: z.string().max(2000).optional() })).mutation(({ input }) => updateAdminBooking(input.id, input)),
    updateBookingStatus: adminProcedure.input(z.object({ id: z.string().min(1).max(40), status: bookingStatus })).mutation(({ input, ctx }) => updateAdminBookingStatus(input.id, input.status, ctx.user.id)),
    products: adminProcedure.query(() => listAdminProducts()),
    saveProduct: adminProcedure.input(productAdminInput).mutation(({ input }) => saveAdminProduct(input)),
    disableProduct: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteAdminProduct(input.id)),
    restoreProduct: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => restoreAdminProduct(input.id)),
    catalog: adminProcedure.query(() => listAdminCatalogSettings()),
    saveCategory: adminProcedure.input(categoryInput).mutation(({ input }) => saveAdminCategory(input)),
    saveSize: adminProcedure.input(sizeInput).mutation(({ input }) => saveAdminSize(input)),
    saveExtra: adminProcedure.input(extraInput).mutation(({ input }) => saveAdminExtra(input)),
    users: adminProcedure.query(() => listAdminUsers()),
    setUserActive: adminProcedure.input(z.object({ id: z.number().int().positive(), isActive: z.boolean() })).mutation(({ input, ctx }) => { if (input.id === ctx.user.id && !input.isActive) throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot disable your own admin account" }); return setAdminUserActive(input.id, input.isActive); }),
    content: adminProcedure.query(() => listAdminContent()),
    saveSetting: adminProcedure.input(z.object({ settingKey: z.string().trim().min(1).max(120), valueAr: z.string().max(10000).optional(), valueEn: z.string().max(10000).optional(), value: z.string().max(10000).optional() })).mutation(({ input }) => saveAdminSetting(input)),
    saveHours: adminProcedure.input(z.object({ dayOfWeek: z.number().int().min(0).max(6), openTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(), closeTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(), isOpen: z.boolean() })).mutation(({ input }) => saveAdminHours(input)),
    saveMedia: adminProcedure.input(z.object({ name: z.string().trim().min(1).max(180), url: mediaUrl, storageKey: z.string().max(1000).optional(), mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]), sizeBytes: z.number().int().positive().max(10_000_000), altAr: z.string().max(1000).optional(), altEn: z.string().max(1000).optional(), usageSection: z.string().max(120).optional(), productId: z.number().int().positive().optional() })).mutation(({ input }) => saveAdminMedia(input)),
    updateMedia: adminProcedure.input(z.object({ id: z.number().int().positive(), name: z.string().trim().min(1).max(180), altAr: z.string().max(1000).optional(), altEn: z.string().max(1000).optional(), usageSection: z.string().max(120).optional(), productId: z.number().int().positive().optional() })).mutation(({ input }) => updateAdminMedia(input)),
    deleteMedia: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteAdminMedia(input.id)),
  }),
});

export type AppRouter = typeof appRouter;
