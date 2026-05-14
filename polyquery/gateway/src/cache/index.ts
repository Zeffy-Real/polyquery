// ============================================================
// Unified Cache Service (L1 exact + L2 semantic + hot-key promotion)
// ============================================================

import type { ChatRequest, ChatResponse } from "@polyquery/shared";
import { L1ExactCache } from "./l1-exact";
import { L2SemanticCache } from "./l2-semantic";
import { getEmbedding } from "./embedding";

export class CacheService {
  private l1 = new L1ExactCache(10000, 3600);
  private l2 = new L2SemanticCache(50000, 0.92);
  private hotKeys = new Map<string, number>();

  /**
   * Lookup a request in both cache levels.
   * L1 (exact match) is checked first, then L2 (semantic).
   * Frequently hit L2 entries are promoted to L1.
   */
  async lookup(request: ChatRequest): Promise<{
    hit: boolean;
    level?: "l1" | "l2";
    response?: ChatResponse;
    tokensUsed?: number;
    cost?: number;
  }> {
    // L1: exact match
    const l1Key = this.l1.getKey(request);
    const l1Entry = this.l1.get(l1Key);
    if (l1Entry) {
      return {
        hit: true,
        level: "l1",
        response: l1Entry.response,
        tokensUsed: l1Entry.tokensUsed,
        cost: l1Entry.cost,
      };
    }

    // L2: semantic match
    const l2Entry = await this.l2.search(request);
    if (l2Entry) {
      const count = (this.hotKeys.get(l2Entry.id) || 0) + 1;
      this.hotKeys.set(l2Entry.id, count);

      // Promote hot L2 entries to L1 (3+ hits)
      if (count >= 3) {
        this.l1.set(l1Key, {
          response: l2Entry.response,
          tokensUsed: l2Entry.tokensUsed,
          cost: l2Entry.cost,
          model: l2Entry.model,
        });
      }

      return {
        hit: true,
        level: "l2",
        response: l2Entry.response,
        tokensUsed: l2Entry.tokensUsed,
        cost: l2Entry.cost,
      };
    }

    return { hit: false };
  }

  /**
   * Store a response in both cache levels.
   */
  async store(
    request: ChatRequest,
    response: ChatResponse,
    tokensUsed: number,
    cost: number,
    model: string,
  ): Promise<void> {
    // Always store in L1
    const l1Key = this.l1.getKey(request);
    this.l1.set(l1Key, { response, tokensUsed, cost, model });

    // Async write to L2
    const text = request.messages
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");
    const embedding = await getEmbedding(text);
    if (embedding.length > 0) {
      this.l2.asyncWrite({
        embedding,
        response,
        tokensUsed,
        cost,
        model,
        createdAt: Date.now(),
      });
    }
  }

  clearAll(): void {
    this.l1.clear();
    this.l2.clear();
    this.hotKeys.clear();
  }
}

export const cacheService = new CacheService();
