import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, ProviderHealth } from "@polyquery/shared";

export class OpenAIAdapter implements ModelAdapter {
  readonly provider = "openai";
  readonly models = ["gpt-4o", "gpt-4o-mini", "gpt-4.1", "o1", "o3-mini"];
  private apiKey: string;
  private baseUrl = "https://api.openai.com/v1";

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.OPENAI_API_KEY || "";
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const model = request.model.replace("openai/", "");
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
      throw new Error(`OpenAI error: ${res.status} ${await res.text()}`);
    }
    return res.json() as Promise<ChatResponse>;
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("openai/", "");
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
        stream_options: { include_usage: true },
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI stream error: ${res.status} ${await res.text()}`);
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
