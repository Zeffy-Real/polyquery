import { createMiddleware } from "hono/factory";
import { RateLimiter } from "../core/rate-limiter";

const limiter = new RateLimiter();

export const rateLimit = createMiddleware(async (c, next) => {
  const apiKey = c.get("apiKey");
  const key = apiKey?.id || c.req.header("X-Forwarded-For") || c.req.header("Host") || "unknown";

  const result = limiter.check(key, apiKey?.rateLimit ?? undefined);

  c.res.headers.set("X-RateLimit-Remaining", result.remaining.toString());
  c.res.headers.set("X-RateLimit-Reset", result.resetAt.toString());

  if (!result.allowed) {
    return c.json({ error: { message: "Rate limit exceeded. Try again later." } }, 429);
  }

  await next();
});
