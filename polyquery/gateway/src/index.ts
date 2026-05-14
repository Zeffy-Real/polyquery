import { Hono } from "hono";
import { cors } from "hono/cors";
import { initializeDatabase } from "./db/schema";
import { seedDatabase } from "./db/seed";
import { auditLog } from "./middleware/audit-log";
import { apiKeyAuth } from "./middleware/auth";
import { rateLimit } from "./middleware/rate-limit";
import { gatewayRoutes } from "./routes/gateway";
import { adminRoutes } from "./routes/admin";

const app = new Hono();

app.use("*", cors({
  origin: "*",
  allowMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
  maxAge: 86400,
}));

app.use("*", auditLog);

// API routes with auth and rate limiting
app.use("/v1/*", apiKeyAuth, rateLimit);

try {
  initializeDatabase();
  seedDatabase();
  console.log("Database initialized successfully");
} catch (error) {
  console.error("Failed to initialize database:", error);
  process.exit(1);
}

app.route("/v1", gatewayRoutes);
app.route("/admin", adminRoutes);

app.get("/health", (c) => c.json({ status: "ok", timestamp: new Date().toISOString() }));

const port = parseInt(process.env.GATEWAY_PORT || "3001");

export default {
  port,
  fetch: app.fetch,
};

declare module "hono" {
  interface ContextVariableMap {
    apiKey: {
      id: string;
      projectId: string;
      workspaceId: string;
      orgId: string;
      role: string;
      rateLimit: number | null;
    };
    user: {
      id: string;
      email: string;
      name: string;
    };
  }
}
