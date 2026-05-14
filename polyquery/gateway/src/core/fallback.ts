import type { ChatRequest, ChatResponse, FallbackTrace } from "@polyquery/shared";
import { registry } from "../adapters/registry";

const FALLBACK_CHAINS: Record<string, { provider: string; model: string }[]> = {
  "openai": [
    { provider: "openai", model: "openai/gpt-4o-mini" },
    { provider: "anthropic", model: "anthropic/claude-sonnet-4-6" },
    { provider: "google", model: "google/gemini-2.5-flash" },
    { provider: "openai-compat", model: "openai-compat/llama3.1" },
  ],
  "anthropic": [
    { provider: "anthropic", model: "anthropic/claude-haiku-4-5" },
    { provider: "openai", model: "openai/gpt-4o-mini" },
    { provider: "google", model: "google/gemini-2.5-flash" },
  ],
  "google": [
    { provider: "google", model: "google/gemini-2.5-flash" },
    { provider: "openai", model: "openai/gpt-4o-mini" },
  ],
  "openai-compat": [
    { provider: "openai", model: "openai/gpt-4o-mini" },
    { provider: "anthropic", model: "anthropic/claude-haiku-4-5" },
  ],
};

const TIMEOUTS = [30000, 15000, 8000];

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<T>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function executeWithFallback(
  provider: string,
  model: string,
  request: ChatRequest
): Promise<{ response: ChatResponse; trace: FallbackTrace[]; usedModel: string }> {
  const trace: FallbackTrace[] = [];

  // Try primary
  const primary = registry.get(provider);
  if (primary) {
    const start = Date.now();
    try {
      const resp = await withTimeout(primary.chat(request), TIMEOUTS[0]);
      trace.push({ attempt: 0, providerName: provider as FallbackTrace["providerName"], model, latency_ms: Date.now() - start });
      return { response: resp, trace, usedModel: model };
    } catch (e: unknown) {
      const err = e as Error;
      trace.push({ attempt: 0, providerName: provider as FallbackTrace["providerName"], model, error: err.message, latency_ms: Date.now() - start });
    }
  }

  // Fallback chain
  const chain = FALLBACK_CHAINS[provider] || [];
  for (let i = 0; i < Math.min(chain.length, 3); i++) {
    const fb = chain[i];
    const adapter = registry.get(fb.provider);
    if (!adapter) continue;

    const start = Date.now();
    try {
      const resp = await withTimeout(
        adapter.chat({ ...request, model: fb.model }),
        TIMEOUTS[Math.min(i, TIMEOUTS.length - 1)]
      );
      trace.push({ attempt: i + 1, providerName: fb.provider as FallbackTrace["providerName"], model: fb.model, latency_ms: Date.now() - start });
      return { response: resp, trace, usedModel: fb.model };
    } catch (e: unknown) {
      const err = e as Error;
      trace.push({ attempt: i + 1, providerName: fb.provider as FallbackTrace["providerName"], model: fb.model, error: err.message, latency_ms: Date.now() - start });
    }
  }

  throw new Error(`All models failed: ${JSON.stringify(trace)}`);
}
