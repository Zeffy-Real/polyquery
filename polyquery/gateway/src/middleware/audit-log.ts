import { createMiddleware } from "hono/factory";

export const auditLog = createMiddleware(async (c, next) => {
  const start = Date.now();
  await next();
  const duration = Date.now() - start;

  const apiKey = c.get("apiKey");
  console.log(JSON.stringify({
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    duration_ms: duration,
    api_key_id: apiKey?.id || "anonymous",
    project_id: apiKey?.projectId || "unknown",
    timestamp: new Date().toISOString(),
  }));
});
