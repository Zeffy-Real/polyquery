// ============================================================
// L1 Exact-Match Cache (LRU with SHA256 key)
// ============================================================

import { createHash } from "crypto";
import type { ChatRequest, ChatResponse } from "@polyquery/shared";

interface L1Entry {
  response: ChatResponse;
  tokensUsed: number;
  cost: number;
  model: string;
  createdAt: number;
}

export class L1ExactCache {
  private store = new Map<string, L1Entry>();
  private accessOrder: string[] = [];
  private maxSize: number;
  private ttlMs: number;

  constructor(maxSize = 10000, ttlSeconds = 3600) {
    this.maxSize = maxSize;
    this.ttlMs = ttlSeconds * 1000;
  }

  /**
   * Generate a deterministic SHA256 key for a ChatRequest.
   * Only includes fields that affect the LLM response.
   */
  getKey(request: ChatRequest): string {
    const data = JSON.stringify({
      model: request.model,
      messages: request.messages,
      temperature: request.temperature,
      max_tokens: request.max_tokens,
    });
    return createHash("sha256").update(data).digest("hex");
  }

  get(key: string): L1Entry | null {
    const entry = this.store.get(key);
    if (!entry) return null;

    // TTL expiry
    if (Date.now() - entry.createdAt > this.ttlMs) {
      this.store.delete(key);
      this.accessOrder = this.accessOrder.filter((k) => k !== key);
      return null;
    }

    // Move to end of access order (LRU)
    this.accessOrder = this.accessOrder.filter((k) => k !== key);
    this.accessOrder.push(key);
    return entry;
  }

  set(key: string, entry: Omit<L1Entry, "createdAt">): void {
    this.store.set(key, { ...entry, createdAt: Date.now() });

    // Move to end of access order
    this.accessOrder = this.accessOrder.filter((k) => k !== key);
    this.accessOrder.push(key);

    // Evict oldest if over capacity
    if (this.store.size > this.maxSize) {
      const oldest = this.accessOrder.shift();
      if (oldest) this.store.delete(oldest);
    }
  }

  clear(): void {
    this.store.clear();
    this.accessOrder = [];
  }

  size(): number {
    return this.store.size;
  }
}
