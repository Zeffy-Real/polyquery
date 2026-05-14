export class RateLimiter {
  private windows = new Map<string, { count: number; resetAt: number }>();

  constructor(private defaultMax: number = 1000, private windowMs: number = 60000) {}

  check(key: string, maxOverride?: number): { allowed: boolean; remaining: number; resetAt: number } {
    const max = maxOverride ?? this.defaultMax;
    const now = Date.now();
    const entry = this.windows.get(key);

    if (!entry || now > entry.resetAt) {
      this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, remaining: max - 1, resetAt: now + this.windowMs };
    }

    entry.count++;
    if (entry.count > max) {
      return { allowed: false, remaining: 0, resetAt: entry.resetAt };
    }

    return { allowed: true, remaining: max - entry.count, resetAt: entry.resetAt };
  }

  // Clean expired windows every 5 minutes
  private cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of this.windows) {
      if (now > entry.resetAt) this.windows.delete(key);
    }
  }, 300000);

  destroy(): void {
    clearInterval(this.cleanupTimer);
    this.windows.clear();
  }
}
