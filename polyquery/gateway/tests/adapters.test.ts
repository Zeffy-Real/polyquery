import { describe, it, expect } from "bun:test";
import { registry } from "../src/adapters/registry";

describe("AdapterRegistry", () => {
  it("should have all 4 providers registered", () => {
    expect(registry.get("openai")).toBeDefined();
    expect(registry.get("anthropic")).toBeDefined();
    expect(registry.get("google")).toBeDefined();
    expect(registry.get("openai-compat")).toBeDefined();
  });

  it("should return undefined for unknown provider", () => {
    expect(registry.get("nonexistent")).toBeUndefined();
  });

  it("should list models with provider prefix", () => {
    const models = registry.getModels();
    expect(models.length).toBeGreaterThan(0);
    expect(models[0].model).toContain("/");
    expect(models[0].provider).toBeDefined();
  });

  it("should return correct provider name for each adapter", () => {
    expect(registry.get("openai")!.provider).toBe("openai");
    expect(registry.get("anthropic")!.provider).toBe("anthropic");
    expect(registry.get("google")!.provider).toBe("google");
    expect(registry.get("openai-compat")!.provider).toBe("openai-compat");
  });
});
