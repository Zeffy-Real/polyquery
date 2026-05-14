import { Hono } from "hono";

const app = new Hono();

app.get("/health", (c) => c.json({ status: "ok" }));

const port = parseInt(process.env.GATEWAY_PORT || "3001");

export default {
  port,
  fetch: app.fetch,
};
