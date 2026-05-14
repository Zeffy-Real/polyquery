import { Hono } from "hono";
import { password } from "bun";
import { sessionAuth } from "../middleware/auth";
import {
  listWorkspaces, createWorkspace,
  listProjects, createProject,
  createApiKey, listApiKeys, revokeApiKey,
  getDashboardOverview, getUsageLogs,
} from "../services/tenant";
import { getDb } from "../db/connection";

export const adminRoutes = new Hono();

// Login does NOT require session auth — placed before .use("*", sessionAuth)
adminRoutes.post("/auth/login", async (c) => {
  const { email, password: pwd } = await c.req.json();
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
  if (!user) return c.json({ error: "Invalid credentials" }, 401);

  const valid = password.verifySync(pwd, user.password_hash);
  if (!valid) return c.json({ error: "Invalid credentials" }, 401);

  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ id: user.id, email: user.email, name: user.name })).toString("base64url");
  const token = `${header}.${payload}.sig`;
  return c.json({ token, user: { id: user.id, email: user.email, name: user.name } });
});

// All routes below require session auth
adminRoutes.use("*", sessionAuth);

function getOrgId(user: { id: string }): string {
  const db = getDb();
  const role = db.prepare("SELECT scope_id FROM user_roles WHERE user_id = ? AND role = 'owner' LIMIT 1").get(user.id) as any;
  if (!role) throw new Error("No organization found");
  return role.scope_id;
}

// Dashboard
adminRoutes.get("/dashboard/overview", (c) => {
  const user = c.get("user");
  try {
    const orgId = getOrgId(user);
    return c.json(getDashboardOverview(orgId));
  } catch {
    return c.json({ error: "No organization found" }, 404);
  }
});

// Workspaces
adminRoutes.get("/workspaces", (c) => {
  const user = c.get("user");
  try {
    const orgId = getOrgId(user);
    return c.json(listWorkspaces(orgId));
  } catch {
    return c.json({ error: "No organization found" }, 404);
  }
});

adminRoutes.post("/workspaces", async (c) => {
  const user = c.get("user");
  const { name } = await c.req.json();
  const orgId = getOrgId(user);
  return c.json(createWorkspace(orgId, name), 201);
});

// Projects
adminRoutes.get("/workspaces/:wsId/projects", (c) => {
  const { wsId } = c.req.param();
  return c.json(listProjects(wsId));
});

adminRoutes.post("/workspaces/:wsId/projects", async (c) => {
  const { wsId } = c.req.param();
  const { name, defaultModel } = await c.req.json();
  return c.json(createProject(wsId, name, defaultModel), 201);
});

// API Keys
adminRoutes.get("/projects/:projId/keys", (c) => {
  const { projId } = c.req.param();
  return c.json(listApiKeys(projId));
});

adminRoutes.post("/projects/:projId/keys", async (c) => {
  const { projId } = c.req.param();
  const { name, role } = await c.req.json();
  const result = createApiKey(projId, name, role);
  return c.json({ ...result.key, raw_key: result.rawKey }, 201);
});

adminRoutes.delete("/api-keys/:id", (c) => {
  const { id } = c.req.param();
  revokeApiKey(id);
  return c.json({ ok: true });
});

// Logs
adminRoutes.get("/logs", (c) => {
  const user = c.get("user");
  const orgId = getOrgId(user);
  const limit = parseInt(c.req.query("limit") || "50");
  const offset = parseInt(c.req.query("offset") || "0");
  return c.json(getUsageLogs(orgId, limit, offset));
});
