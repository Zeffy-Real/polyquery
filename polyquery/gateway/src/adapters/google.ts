import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, ChatMessage, ProviderHealth } from "@polyquery/shared";

interface GoogleContentPart {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

interface GoogleContent {
  role: "user" | "model";
  parts: GoogleContentPart[];
}

interface GoogleSafetyRating {
  category: string;
  probability: string;
}

interface GoogleCandidate {
  content: GoogleContent;
  finishReason: string;
  safetyRatings: GoogleSafetyRating[];
}

interface GoogleUsageMetadata {
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
}

interface GoogleGenerateResponse {
  candidates: GoogleCandidate[];
  usageMetadata: GoogleUsageMetadata;
  modelVersion: string;
}

export class GoogleAdapter implements ModelAdapter {
  readonly provider = "google";
  readonly models = ["gemini-2.5-pro", "gemini-2.5-flash"];
  private apiKey: string;
  private baseUrl = "https://generativelanguage.googleapis.com/v1";

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.GOOGLE_API_KEY || "";
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const model = request.model.replace("google/", "");
    const contents = this.convertMessagesToGoogle(request.messages);

    const generationConfig: Record<string, unknown> = {};
    if (request.temperature !== undefined) {
      generationConfig.temperature = request.temperature;
    }
    if (request.max_tokens !== undefined) {
      generationConfig.maxOutputTokens = request.max_tokens;
    }

    const body: Record<string, unknown> = { contents };
    if (Object.keys(generationConfig).length > 0) {
      body.generationConfig = generationConfig;
    }

    const url = `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Google error: ${res.status} ${await res.text()}`);
    }

    const data = (await res.json()) as GoogleGenerateResponse;
    return this.convertResponse(data, model);
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("google/", "");
    const contents = this.convertMessagesToGoogle(request.messages);

    const generationConfig: Record<string, unknown> = {};
    if (request.temperature !== undefined) {
      generationConfig.temperature = request.temperature;
    }
    if (request.max_tokens !== undefined) {
      generationConfig.maxOutputTokens = request.max_tokens;
    }

    const body: Record<string, unknown> = { contents };
    if (Object.keys(generationConfig).length > 0) {
      body.generationConfig = generationConfig;
    }

    const url = `${this.baseUrl}/models/${model}:streamGenerateContent?alt=sse&key=${this.apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Google stream error: ${res.status} ${await res.text()}`);
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const streamId = `google-${Date.now()}`;
    const created = Math.floor(Date.now() / 1000);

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
          try {
            const parsed = JSON.parse(data) as GoogleGenerateResponse;
            const text = parsed.candidates?.[0]?.content?.parts
              ?.filter((p) => p.text)
              .map((p) => p.text!)
              .join("") || "";

            if (text) {
              const finishReason = this.mapFinishReason(parsed.candidates[0]?.finishReason);
              yield {
                id: streamId,
                object: "chat.completion.chunk",
                created,
                model,
                choices: [
                  {
                    index: 0,
                    delta: { role: "assistant", content: text },
                    finish_reason: finishReason,
                  },
                ],
              };
            }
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
      const url = `${this.baseUrl}/models?key=${this.apiKey}`;
      const res = await fetch(url);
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

  private convertMessagesToGoogle(messages: ChatMessage[]): GoogleContent[] {
    // Find the system message text
    const systemMessage = messages.find((m) => m.role === "system");
    const systemText = systemMessage?.content || "";

    const contents: GoogleContent[] = [];
    let firstUserHandled = false;

    for (const msg of messages) {
      if (msg.role === "system") {
        // Gemini doesn't have native system role; prepend to first user message
        continue;
      }
      const role = msg.role === "assistant" ? "model" : "user";

      let content = msg.content;
      // Prepend system text to first user message
      if (role === "user" && systemText && !firstUserHandled) {
        content = `[System: ${systemText}]\n\n${content}`;
        firstUserHandled = true;
      }

      // Merge consecutive messages from same role
      const last = contents[contents.length - 1];
      if (last && last.role === role) {
        last.parts.push({ text: content });
      } else {
        contents.push({ role, parts: [{ text: content }] });
      }
    }
    return contents;
  }

  private convertResponse(data: GoogleGenerateResponse, model: string): ChatResponse {
    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts
      ?.filter((p) => p.text)
      .map((p) => p.text!)
      .join("") || "";

    return {
      id: `google-${Date.now()}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: text },
          finish_reason: this.mapFinishReason(candidate?.finishReason),
        },
      ],
      usage: {
        prompt_tokens: data.usageMetadata?.promptTokenCount || 0,
        completion_tokens: data.usageMetadata?.candidatesTokenCount || 0,
        total_tokens: data.usageMetadata?.totalTokenCount || 0,
      },
    };
  }

  private mapFinishReason(reason?: string): ChatResponse["choices"][0]["finish_reason"] {
    switch (reason) {
      case "STOP":
        return "stop";
      case "MAX_TOKENS":
        return "length";
      case "SAFETY":
        return "content_filter";
      case "RECITATION":
        return "content_filter";
      default:
        return null;
    }
  }
}
