import { Hono } from "hono";
import { cors } from "hono/cors";
import { initializeDatabase } from "./db/schema";
import { seedDatabase } from "./db/seed";

const app = new Hono();

app.use("*", cors());

initializeDatabase();
seedDatabase();

app.get("/health", (c) => c.json({ status: "ok", timestamp: new Date().toISOString() }));

const port = parseInt(process.env.GATEWAY_PORT || "3001");

export default {
  port,
  fetch: app.fetch,
};
