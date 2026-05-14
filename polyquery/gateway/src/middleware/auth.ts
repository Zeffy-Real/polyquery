import { createMiddleware } from "hono/factory";
import { getDb } from "../db/connection";
import { hashApiKey } from "../core/crypto";

export const apiKeyAuth = createMiddleware(async (c, next) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return c.json({ error: { message: "Missing or invalid Authorization header" } }, 401);
  }

  const rawKey = authHeader.slice(7);
  const keyHash = hashApiKey(rawKey);

  const db = getDb();
  const key = db.prepare(`
    SELECT ak.id, ak.project_id, ak.role, ak.rate_limit, ak.expires_at, ak.is_active,
           w.id as workspace_id, w.org_id
    FROM api_keys ak
    JOIN projects p ON ak.project_id = p.id
    JOIN workspaces w ON p.workspace_id = w.id
    WHERE ak.key_hash = ? AND ak.is_active = 1
  `).get(keyHash) as Record<string, unknown> | undefined;

  if (!key) {
    return c.json({ error: { message: "Invalid API key" } }, 401);
  }

  if (key.expires_at && new Date(key.expires_at as string) < new Date()) {
    return c.json({ error: { message: "API key expired" } }, 401);
  }

  c.set("apiKey", {
    id: key.id as string,
    projectId: key.project_id as string,
    workspaceId: key.workspace_id as string,
    orgId: key.org_id as string,
    role: key.role as string,
    rateLimit: key.rate_limit as number | null,
  });

  await next();
});

export const sessionAuth = createMiddleware(async (c, next) => {
  const authHeader = c.req.header("Authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return c.json({ error: { message: "Unauthorized" } }, 401);
  }
  try {
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error("Invalid token format");
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    c.set("user", { id: payload.id, email: payload.email, name: payload.name });
    await next();
  } catch {
    return c.json({ error: { message: "Invalid token" } }, 401);
  }
});
