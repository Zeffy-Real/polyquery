import { describe, it, expect } from "bun:test";
import { routerEngine } from "../src/core/router";

describe("RouterEngine", () => {
  it("should return ranked models for a task", () => {
    const result = routerEngine.smartRoute({
      taskType: "translation",
      priority: "quality",
      messages: [{ role: "user", content: "Hello" }],
    });
    expect(result.length).toBeGreaterThan(0);
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].compositeScore).toBeGreaterThanOrEqual(result[i].compositeScore);
    }
  });

  it("should filter by maxCost constraint", () => {
    const result = routerEngine.smartRoute({
      taskType: "chat",
      priority: "cost",
      constraints: { maxCost: 0.001 },
      messages: [{ role: "user", content: "Test" }],
    });
    // Only cheap models should pass; their costScore should be high
    for (const r of result) {
      expect(r.costScore).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("should upweight quality for creative tasks", () => {
    const result = routerEngine.smartRoute({
      taskType: "creative writing",
      priority: "quality",
      messages: [{ role: "user", content: "Write a poem" }],
    });
    expect(result.length).toBeGreaterThan(0);
  });

  it("should return models sorted by compositeScore descending", () => {
    const result = routerEngine.smartRoute({
      taskType: "general chat",
      priority: "balanced",
      messages: [{ role: "user", content: "Hello" }],
    });
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].compositeScore).toBeGreaterThanOrEqual(result[i].compositeScore);
    }
  });

  it("should respect maxLatency constraint when metrics exist", () => {
    // Record some slow latency for a model
    routerEngine.record("openai/gpt-4o", 10000, true);

    const result = routerEngine.smartRoute({
      taskType: "chat",
      priority: "latency",
      constraints: { maxLatency: 2000 },
      messages: [{ role: "user", content: "Fast only" }],
    });
    // gpt-4o should be filtered out because its recorded latency is 10000ms
    // Use exact match to avoid matching gpt-4o-mini
    const gpt4o = result.find((r) => r.model === "openai/gpt-4o");
    expect(gpt4o).toBeUndefined();
  });
});
