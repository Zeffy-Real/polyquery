// ============================================================
// L2 Semantic Cache (in-memory vector search via cosine similarity)
// ============================================================

import type { ChatRequest, ChatResponse } from "@polyquery/shared";
import { getEmbedding, cosineSimilarity } from "./embedding";

interface L2Entry {
  id: string;
  embedding: number[];
  response: ChatResponse;
  tokensUsed: number;
  cost: number;
  model: string;
  createdAt: number;
}

export class L2SemanticCache {
  private entries: L2Entry[] = [];
  private maxSize: number;
  private threshold: number;
  private writeQueue: Omit<L2Entry, "id">[] = [];

  constructor(maxSize = 50000, threshold = 0.92) {
    this.maxSize = maxSize;
    this.threshold = threshold;

    // Periodically flush writes in batches to avoid blocking
    setInterval(() => this.flush(), 5000);
  }

  /**
   * Search for a semantically similar cached response.
   * Returns null if no entry meets the similarity threshold.
   */
  async search(request: ChatRequest): Promise<L2Entry | null> {
    const text = this.requestToText(request);
    const embedding = await getEmbedding(text);
    if (embedding.length === 0) return null;

    let best: L2Entry | null = null;
    let bestScore = 0;

    for (const entry of this.entries) {
      const score = cosineSimilarity(embedding, entry.embedding);
      if (score > bestScore && score >= this.threshold) {
        bestScore = score;
        best = entry;
      }
    }

    return best;
  }

  /**
   * Queue an entry for async write (non-blocking).
   */
  asyncWrite(entry: Omit<L2Entry, "id">): void {
    this.writeQueue.push(entry);
  }

  /**
   * Flush the write queue to the searchable entries array.
   */
  private flush(): void {
    if (this.writeQueue.length === 0) return;
    const batch = this.writeQueue.splice(0);
    for (const item of batch) {
      this.entries.push({ ...item, id: crypto.randomUUID() });
    }
    // Evict oldest entries if over capacity
    while (this.entries.length > this.maxSize) {
      this.entries.shift();
    }
  }

  clear(): void {
    this.entries = [];
    this.writeQueue = [];
  }

  /**
   * Convert a ChatRequest to a single text string for embedding.
   */
  private requestToText(request: ChatRequest): string {
    return request.messages
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");
  }
}
