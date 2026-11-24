import { COOKIE_NAME, ONE_YEAR_MS, OAUTH_STATE_COOKIE, decodeOAuthState, encodeOAuthState } from "@shared/const";
import { parse as parseCookieHeader } from "cookie";
import { randomUUID } from "node:crypto";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

function getOAuthStateCookieOptions() {
  return { path: "/", maxAge: 600_000, secure: true, httpOnly: true, sameSite: "lax" as const };
}

const DEFAULT_PUBLIC_ORIGIN = "https://albarandacof-mcztixst.manus.space";

function firstHeaderValue(value: string | undefined) {
  return value?.split(",")[0]?.trim();
}

function normalizeOrigin(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.pathname !== "/" || url.search || url.hash) return undefined;
    const hostname = url.hostname.toLowerCase();
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
    if (url.protocol !== "https:" && !isLocal) return undefined;
    if (hostname.endsWith(".a.run.app") || hostname.endsWith(".run.app")) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

function isInternalRuntimeHost(host: string) {
  const hostname = host.replace(/^https?:\/\//i, "").split("/")[0].split(":")[0].toLowerCase();
  return hostname.endsWith(".a.run.app") || hostname.endsWith(".run.app");
}

function getRequestedOrigin(req: Request) {
  const origin = normalizeOrigin(getQueryParam(req, "origin"));
  if (!origin) return undefined;
  const hostname = new URL(origin).hostname.toLowerCase();
  const isKnownManusHost = hostname.endsWith(".manus.computer") || hostname.endsWith(".manus.space");
  const configured = normalizeOrigin(process.env.PUBLIC_APP_ORIGIN);
  return isKnownManusHost || origin === configured || origin === DEFAULT_PUBLIC_ORIGIN ? origin : undefined;
}

/** Resolve the browser-facing callback origin, never an internal Cloud Run host. */
export function getOAuthRedirectUri(req: Request) {
  const requestedOrigin = getRequestedOrigin(req);
  if (requestedOrigin) return `${requestedOrigin}/api/oauth/callback`;

  const forwardedHost = firstHeaderValue(req.get("x-forwarded-host"));
  const requestHost = firstHeaderValue(req.get("host"));
  const candidate = [forwardedHost, requestHost].find(host => host && !isInternalRuntimeHost(host));
  if (candidate) {
    const forwardedProto = firstHeaderValue(req.get("x-forwarded-proto"));
    const protocol = forwardedProto || (candidate.includes(".manus.computer") ? "https" : req.protocol);
    return `${protocol}://${candidate}/api/oauth/callback`;
  }

  const configured = normalizeOrigin(process.env.PUBLIC_APP_ORIGIN) || DEFAULT_PUBLIC_ORIGIN;
  return `${configured}/api/oauth/callback`;
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/oauth/login", (req: Request, res: Response) => {
    const portal = process.env.VITE_OAUTH_PORTAL_URL;
    const appId = process.env.VITE_APP_ID;
    if (!portal || !appId) {
      res.status(503).json({ error: "OAuth is not configured" });
      return;
    }
    const nonce = randomUUID();
    const redirectUri = getOAuthRedirectUri(req);
    const state = encodeOAuthState({ redirectUri, nonce });
    res.cookie(OAUTH_STATE_COOKIE, nonce, getOAuthStateCookieOptions());
    const url = new URL(`${portal}/app-auth`);
    url.searchParams.set("appId", appId);
    url.searchParams.set("redirectUri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("type", "signIn");
    res.redirect(302, url.toString());
  });

  app.get("/api/oauth/callback", async (req: Request, res: Response) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");

    if (!code || !state) {
      res.redirect(302, "/api/oauth/login");
      return;
    }

    // CSRF guard: the nonce in `state` must match the one-time cookie that
    // startLogin set in the browser that began this login. An attacker can
    // forge `state`, but cannot plant this cookie in the victim's browser.
    const { nonce } = decodeOAuthState(state);
    const expectedNonce = parseCookieHeader(req.headers.cookie ?? "")[OAUTH_STATE_COOKIE];
    if (!nonce || nonce !== expectedNonce) {
      // A stale callback URL (for example after refresh/back navigation) must
      // never become a dead-end JSON page. Reject it and begin a fresh,
      // browser-bound OAuth flow without accepting the stale state.
      res.redirect(302, "/api/oauth/login");
      return;
    }
    res.clearCookie(OAUTH_STATE_COOKIE, { ...getOAuthStateCookieOptions(), maxAge: undefined });

    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);

      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }

      await db.upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: new Date(),
      });

      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}
