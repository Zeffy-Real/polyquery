import { Hono } from "hono";
import { cors } from "hono/cors";
import { initializeDatabase } from "./db/schema";
import { seedDatabase } from "./db/seed";
import { auditLog } from "./middleware/audit-log";

const app = new Hono();

app.use("*", cors({
  origin: process.env.NODE_ENV === "production"
    ? ["http://localhost:3000"]
    : "*",
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
}));

app.use("*", auditLog);

try {
  initializeDatabase();
  seedDatabase();
  console.log("Database initialized successfully");
} catch (error) {
  console.error("Failed to initialize database:", error);
  process.exit(1);
}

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
