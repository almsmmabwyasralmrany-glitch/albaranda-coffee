import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { randomUUID } from "node:crypto";
import net from "net";
import fs from "fs";
import path from "path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { sdk } from "./sdk";
import { storagePut } from "../storage";
import { serveStatic, setupVite } from "./vite";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.post("/api/admin/upload", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      if (user.role !== "admin") {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      const body = req.body as { fileName?: unknown; mimeType?: unknown; data?: unknown };
      const fileName = typeof body.fileName === "string" ? body.fileName : "upload";
      const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
      const encoded = typeof body.data === "string" ? body.data : "";
      const allowed: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
      if (!allowed[mimeType]) {
        res.status(400).json({ error: "Only JPEG, PNG, and WebP images are accepted" });
        return;
      }
      const comma = encoded.indexOf(",");
      const base64 = comma >= 0 ? encoded.slice(comma + 1) : encoded;
      if (!base64 || base64.length > 14_000_000 || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
        res.status(400).json({ error: "Invalid or oversized image data" });
        return;
      }
      const buffer = Buffer.from(base64, "base64");
      if (!buffer.length || buffer.length > 10 * 1024 * 1024) {
        res.status(400).json({ error: "Image must be smaller than 10 MB" });
        return;
      }
      const isJpeg = mimeType === "image/jpeg" && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isPng = mimeType === "image/png" && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const isWebp = mimeType === "image/webp" && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
      if (!isJpeg && !isPng && !isWebp) {
        res.status(400).json({ error: "Image content does not match its declared type" });
        return;
      }
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || `image${allowed[mimeType]}`;
      const uploaded = await storagePut(`admin-media/${randomUUID()}-${safeName}`, buffer, mimeType);
      res.status(200).json({ url: uploaded.url, key: uploaded.key, mimeType, sizeBytes: buffer.length });
    } catch (error) {
      console.error("[AdminUpload] failed:", error instanceof Error ? error.message : "unknown error");
      res.status(500).json({ error: "Image upload failed" });
    }
  });
  app.get("/admin", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      if (user.role !== "admin") {
        res.status(403).type("html").send("<!doctype html><meta charset='utf-8'><title>Forbidden</title><main style='font-family:system-ui;max-width:620px;margin:18vh auto;padding:24px;text-align:center'><h1>403</h1><p>ليس لديك صلاحية للوصول إلى لوحة الإدارة.</p><a href='/'>العودة إلى الموقع</a></main>");
        return;
      }
      const devAdminPath = path.resolve(import.meta.dirname, "../admin.html");
      const productionAdminPath = path.resolve(import.meta.dirname, "../server/admin.html");
      const adminPath = fs.existsSync(devAdminPath) ? devAdminPath : productionAdminPath;
      res.status(200).type("html").send(await fs.promises.readFile(adminPath, "utf8"));
    } catch {
      res.redirect(302, "/api/oauth/login");
    }
  });
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
