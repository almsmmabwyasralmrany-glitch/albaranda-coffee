import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import { createBooking, createOrder } from "./db";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({
  createOrder: vi.fn(async () => ({ id: "ORD-TEST", createdAt: "2026-01-01T00:00:00.000Z" })),
  createBooking: vi.fn(async () => ({ id: "BKG-TEST", createdAt: "2026-01-01T00:00:00.000Z" })),
  getUserHistory: vi.fn(async () => ({ orders: [], bookings: [] })),
}));

const context = (user: TrpcContext["user"] = null): TrpcContext => ({
  user,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: {} as TrpcContext["res"],
});

describe("orders and bookings", () => {
  it("accepts a valid public order and passes it to persistence", async () => {
    const result = await appRouter.createCaller(context()).orders.create({
      customerName: "عميل البرندة",
      phone: "+967779548746",
      fulfillment: "استلام من الفرع",
      total: 35,
      items: [{ productId: 1, productName: "Espresso", size: "medium", quantity: 1, unitPrice: 35 }],
    });
    expect(result.id).toBe("ORD-TEST");
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ customerName: "عميل البرندة", total: 35, userId: undefined }));
  });

  it("returns a client error when persistence rejects an unavailable product", async () => {
    vi.mocked(createOrder).mockRejectedValueOnce(new Error("One or more selected products are unavailable"));
    await expect(appRouter.createCaller(context()).orders.create({
      customerName: "عميل البرندة",
      phone: "+967779548746",
      fulfillment: "استلام من الفرع",
      total: 16,
      items: [{ productId: 999, productName: "Fake", size: "medium", quantity: 1, unitPrice: 16 }],
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects a booking outside the supported time format before persistence", async () => {
    await expect(appRouter.createCaller(context()).bookings.create({
      customerName: "عميل البرندة",
      phone: "0779548746",
      visitDate: "2026-10-10",
      visitTime: "06:30",
      guests: 2,
      seating: "داخلية",
    })).rejects.toThrow();
    expect(createBooking).not.toHaveBeenCalled();
  });

  it("requires authentication for account history", async () => {
    await expect(appRouter.createCaller(context()).account.history()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("blocks unauthenticated users from the admin surface", async () => {
    await expect(appRouter.createCaller(context()).admin.dashboard()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("blocks ordinary authenticated users from the admin surface", async () => {
    await expect(appRouter.createCaller(context({
      id: 2,
      openId: "ordinary-user",
      email: "user@example.com",
      name: "Ordinary User",
      loginMethod: "manus",
      role: "user",
      isActive: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    })).admin.dashboard()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
