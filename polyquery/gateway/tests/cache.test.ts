// ============================================================
// Cache Layer Tests
// ============================================================

import { describe, it, expect } from "bun:test";
import { L1ExactCache } from "../src/cache/l1-exact";
import { cosineSimilarity } from "../src/cache/embedding";

describe("L1ExactCache", () => {
  it("should store and retrieve entries", () => {
    const cache = new L1ExactCache(10, 3600);
    const req = {
      model: "openai/gpt-4o",
      messages: [{ role: "user", content: "hello" }],
    } as any;
    const key = cache.getKey(req);
    cache.set(key, {
      response: { id: "1" } as any,
      tokensUsed: 100,
      cost: 0.01,
      model: "gpt-4o",
    });
    expect(cache.get(key)).toBeDefined();
    expect(cache.get(key)!.tokensUsed).toBe(100);
  });

  it("should generate deterministic keys", () => {
    const cache = new L1ExactCache();
    const a = {
      model: "x",
      messages: [{ role: "user", content: "hi" }],
    } as any;
    const b = {
      model: "x",
      messages: [{ role: "user", content: "hi" }],
    } as any;
    expect(cache.getKey(a)).toBe(cache.getKey(b));
  });

  it("should evict oldest entries when over capacity", () => {
    const cache = new L1ExactCache(2);
    cache.set("a", {
      response: {} as any,
      tokensUsed: 0,
      cost: 0,
      model: "x",
    });
    cache.set("b", {
      response: {} as any,
      tokensUsed: 0,
      cost: 0,
      model: "x",
    });
    cache.set("c", {
      response: {} as any,
      tokensUsed: 0,
      cost: 0,
      model: "x",
    });
    expect(cache.get("a")).toBeNull();
    expect(cache.get("b")).toBeDefined();
    expect(cache.get("c")).toBeDefined();
  });

  it("should return null for missing keys", () => {
    const cache = new L1ExactCache();
    expect(cache.get("nonexistent")).toBeNull();
  });

  it("should clear all entries", () => {
    const cache = new L1ExactCache();
    cache.set("a", {
      response: {} as any,
      tokensUsed: 0,
      cost: 0,
      model: "x",
    });
    expect(cache.size()).toBe(1);
    cache.clear();
    expect(cache.size()).toBe(0);
    expect(cache.get("a")).toBeNull();
  });
});

describe("cosineSimilarity", () => {
  it("should return 1 for identical vectors", () => {
    const v = [1, 2, 3];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1, 5);
  });

  it("should return 0 for orthogonal vectors", () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
  });

  it("should return 0 for zero vectors", () => {
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });
});
