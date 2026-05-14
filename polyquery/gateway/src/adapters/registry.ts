import type { ModelAdapter, ProviderHealth } from "@polyquery/shared";
import { OpenAIAdapter } from "./openai";
import { AnthropicAdapter } from "./anthropic";
import { GoogleAdapter } from "./google";
import { OpenAICompatAdapter } from "./openai-compat";
import { MockAdapter } from "./mock";

class AdapterRegistry {
  private adapters = new Map<string, ModelAdapter>();

  constructor() {
    this.register("openai", new OpenAIAdapter());
    this.register("anthropic", new AnthropicAdapter());
    this.register("google", new GoogleAdapter());
    this.register("openai-compat", new OpenAICompatAdapter());
    this.register("mock", new MockAdapter());
  }

  register(provider: string, adapter: ModelAdapter): void {
    this.adapters.set(provider, adapter);
  }

  get(provider: string): ModelAdapter | undefined {
    return this.adapters.get(provider);
  }

  getAll(): ModelAdapter[] {
    return Array.from(this.adapters.values());
  }

  getModels(): { provider: string; model: string }[] {
    const models: { provider: string; model: string }[] = [];
    for (const adapter of this.adapters.values()) {
      for (const model of adapter.models) {
        models.push({ provider: adapter.provider, model: `${adapter.provider}/${model}` });
      }
    }
    return models;
  }

  async checkAllHealth(): Promise<Map<string, ProviderHealth>> {
    const results = new Map<string, ProviderHealth>();
    for (const [provider, adapter] of this.adapters) {
      results.set(provider, await adapter.checkHealth());
    }
    return results;
  }
}

export const registry = new AdapterRegistry();
