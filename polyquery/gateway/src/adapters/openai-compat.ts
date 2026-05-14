import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, ProviderHealth } from "@polyquery/shared";

interface ModelListResponse {
  object: "list";
  data: { id: string; object: "model"; created: number; owned_by: string }[];
}

export class OpenAICompatAdapter implements ModelAdapter {
  readonly provider = "openai-compat";
  models: string[] = [];
  private apiKey: string;
  private baseUrl: string;

  constructor(baseUrl?: string, apiKey?: string) {
    this.baseUrl = baseUrl || process.env.OPENAI_COMPAT_BASE_URL || "http://localhost:11434/v1";
    this.apiKey = apiKey || process.env.OPENAI_COMPAT_API_KEY || "ollama";
  }

  async refreshModels(): Promise<string[]> {
    try {
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      if (res.ok) {
        const data = (await res.json()) as ModelListResponse;
        this.models = data.data.map((m) => m.id);
      }
    } catch {
      // Keep existing models on failure
    }
    return this.models;
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const model = request.model.replace("openai-compat/", "");
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.max_tokens,
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI-compat error: ${res.status} ${await res.text()}`);
    }
    return res.json() as Promise<ChatResponse>;
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("openai-compat/", "");
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: request.messages,
        stream: true,
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI-compat stream error: ${res.status} ${await res.text()}`);
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("data: ")) {
          const data = trimmed.slice(6);
          if (data === "[DONE]") return;
          try {
            yield JSON.parse(data) as ChatChunk;
          } catch {
            // Skip unparseable chunks
          }
        }
      }
    }
  }

  async checkHealth(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      return {
        available: res.ok,
        latency_ms: Date.now() - start,
        success_rate_1h: res.ok ? 1 : 0,
      };
    } catch (e: unknown) {
      const err = e as Error;
      return {
        available: false,
        latency_ms: Date.now() - start,
        success_rate_1h: 0,
        last_error: err.message,
      };
    }
  }
}
