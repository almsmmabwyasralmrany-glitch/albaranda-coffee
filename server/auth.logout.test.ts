import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { COOKIE_NAME } from "../shared/const";
import type { TrpcContext } from "./_core/context";
import { registerOAuthRoutes } from "./_core/oauth";
import { isTransientDatabaseError, withDatabaseRetry } from "./db";

type CookieCall = {
  name: string;
  options: Record<string, unknown>;
};

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext; clearedCookies: CookieCall[] } {
  const clearedCookies: CookieCall[] = [];

  const user: AuthenticatedUser = {
    id: 1,
    openId: "sample-user",
    email: "sample@example.com",
    name: "Sample User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: (name: string, options: Record<string, unknown>) => {
        clearedCookies.push({ name, options });
      },
    } as TrpcContext["res"],
  };

  return { ctx, clearedCookies };
}

describe("auth.logout", () => {
  it("clears the session cookie and reports success", async () => {
    const { ctx, clearedCookies } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.logout();

    expect(result).toEqual({ success: true });
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(COOKIE_NAME);
    expect(clearedCookies[0]?.options).toMatchObject({
      maxAge: -1,
      secure: true,
      sameSite: "none",
      httpOnly: true,
      path: "/",
    });
  });
});

describe("oauth login redirect", () => {
  it("uses HTTPS for the public preview host behind the proxy", () => {
    process.env.VITE_OAUTH_PORTAL_URL = "https://manus.im";
    process.env.VITE_APP_ID = "test-app";
    let loginHandler: ((req: any, res: any) => void) | undefined;
    registerOAuthRoutes({ get: (path: string, handler: (req: any, res: any) => void) => { if (path === "/api/oauth/login") loginHandler = handler; } } as any);
    let redirectedUrl = "";
    const response = { cookie: () => undefined, redirect: (_code: number, url: string) => { redirectedUrl = url; }, status: () => response, json: () => response, clearCookie: () => undefined };
    const request = { protocol: "http", query: {}, get: (header: string) => header === "host" ? "3000-i6r90sjuclgyilvwupa5s-c51d3337.us1.manus.computer" : undefined };
    loginHandler?.(request, response);
    expect(new URL(redirectedUrl).searchParams.get("redirectUri")).toBe("https://3000-i6r90sjuclgyilvwupa5s-c51d3337.us1.manus.computer/api/oauth/callback");
  });

  it("never sends an internal Cloud Run hostname to Manus OAuth", () => {
    process.env.VITE_OAUTH_PORTAL_URL = "https://manus.im";
    process.env.VITE_APP_ID = "test-app";
    let loginHandler: ((req: any, res: any) => void) | undefined;
    registerOAuthRoutes({ get: (path: string, handler: (req: any, res: any) => void) => { if (path === "/api/oauth/login") loginHandler = handler; } } as any);
    let redirectedUrl = "";
    const response = { cookie: () => undefined, redirect: (_code: number, url: string) => { redirectedUrl = url; }, status: () => response, json: () => response, clearCookie: () => undefined };
    const request = { protocol: "http", query: {}, get: (header: string) => header === "host" ? "ss7gxeowv3-p543xnj4ia-ue.a.run.app" : undefined };
    loginHandler?.(request, response);
    const redirectUri = new URL(redirectedUrl).searchParams.get("redirectUri");
    expect(redirectUri).toBe("https://albarandacof-mcztixst.manus.space/api/oauth/callback");
    expect(redirectUri).not.toContain("a.run.app");
  });

  it("uses the browser origin supplied by the preview page", () => {
    process.env.VITE_OAUTH_PORTAL_URL = "https://manus.im";
    process.env.VITE_APP_ID = "test-app";
    let loginHandler: ((req: any, res: any) => void) | undefined;
    registerOAuthRoutes({ get: (path: string, handler: (req: any, res: any) => void) => { if (path === "/api/oauth/login") loginHandler = handler; } } as any);
    let redirectedUrl = "";
    const response = { cookie: () => undefined, redirect: (_code: number, url: string) => { redirectedUrl = url; }, status: () => response, json: () => response, clearCookie: () => undefined };
    const request = { protocol: "http", query: { origin: "https://3000-i6r90sjuclgyilvwupa5s-c51d3337.us1.manus.computer" }, get: (header: string) => header === "host" ? "internal-service.a.run.app" : undefined };
    loginHandler?.(request, response);
    expect(new URL(redirectedUrl).searchParams.get("redirectUri")).toBe("https://3000-i6r90sjuclgyilvwupa5s-c51d3337.us1.manus.computer/api/oauth/callback");
  });

  it("restarts OAuth instead of returning a raw error for an incomplete callback", () => {
    let callbackHandler: ((req: any, res: any) => void) | undefined;
    registerOAuthRoutes({ get: (path: string, handler: (req: any, res: any) => void) => { if (path === "/api/oauth/callback") callbackHandler = handler; } } as any);
    let redirectedTo = "";
    const response = { redirect: (_code: number, url: string) => { redirectedTo = url; }, status: () => response, json: () => response, cookie: () => undefined, clearCookie: () => undefined };
    callbackHandler?.({ query: {}, headers: {} }, response);
    expect(redirectedTo).toBe("/api/oauth/login");
  });

  it("restarts OAuth when a stale callback fails the state check", () => {
    let callbackHandler: ((req: any, res: any) => void) | undefined;
    registerOAuthRoutes({ get: (path: string, handler: (req: any, res: any) => void) => { if (path === "/api/oauth/callback") callbackHandler = handler; } } as any);
    let redirectedTo = "";
    const response = { redirect: (_code: number, url: string) => { redirectedTo = url; }, status: () => response, json: () => response, cookie: () => undefined, clearCookie: () => undefined };
    callbackHandler?.({ query: { code: "stale", state: "bad" }, headers: {} }, response);
    expect(redirectedTo).toBe("/api/oauth/login");
  });
});

describe("database retry policy", () => {
  it("recognizes transient connection failures", () => {
    expect(isTransientDatabaseError({ cause: { code: "ETIMEDOUT" } })).toBe(true);
    expect(isTransientDatabaseError({ code: "ECONNRESET" })).toBe(true);
    expect(isTransientDatabaseError({ code: "VALIDATION_ERROR" })).toBe(false);
  });

  it("retries a transient operation and eventually succeeds", async () => {
    let attempts = 0;
    const result = await withDatabaseRetry(async () => {
      attempts += 1;
      if (attempts < 3) throw { cause: { code: "ETIMEDOUT" } };
      return "ok";
    });
    expect(result).toBe("ok");
    expect(attempts).toBe(3);
  });

  it("does not retry permanent failures", async () => {
    let attempts = 0;
    await expect(withDatabaseRetry(async () => {
      attempts += 1;
      throw { code: "ER_DUP_ENTRY" };
    })).rejects.toMatchObject({ code: "ER_DUP_ENTRY" });
    expect(attempts).toBe(1);
  });
});
