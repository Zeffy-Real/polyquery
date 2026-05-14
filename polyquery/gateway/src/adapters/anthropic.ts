import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, ChatMessage, ProviderHealth } from "@polyquery/shared";

interface AnthropicContentBlock {
  type: "text";
  text: string;
}

interface AnthropicMessage {
  role: "user" | "assistant";
  content: string | AnthropicContentBlock[];
}

interface AnthropicResponse {
  id: string;
  type: "message";
  role: "assistant";
  content: AnthropicContentBlock[];
  model: string;
  stop_reason: "end_turn" | "max_tokens" | "stop_sequence" | "tool_use" | null;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

interface AnthropicSSEData {
  type: "message_start" | "content_block_delta" | "message_delta" | "message_stop" | "ping";
  message?: AnthropicResponse;
  delta?: {
    type: "text_delta";
    text: string;
  };
  usage?: {
    input_tokens: number;
    output_tokens: number;
  };
}

export class AnthropicAdapter implements ModelAdapter {
  readonly provider = "anthropic";
  readonly models = ["claude-opus-4-7", "claude-sonnet-4-6", "claude-haiku-4-5"];
  private apiKey: string;
  private baseUrl = "https://api.anthropic.com/v1";

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.ANTHROPIC_API_KEY || "";
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const model = request.model.replace("anthropic/", "");

    // Extract system message
    const systemMessages = request.messages.filter((m) => m.role === "system");
    const nonSystemMessages = request.messages.filter((m) => m.role !== "system");

    const body: Record<string, unknown> = {
      model,
      messages: nonSystemMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      max_tokens: request.max_tokens || 4096,
    };

    if (systemMessages.length > 0) {
      body.system = systemMessages.map((m) => m.content).join("\n");
    }

    if (request.temperature !== undefined) {
      body.temperature = request.temperature;
    }

    const res = await fetch(`${this.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Anthropic error: ${res.status} ${await res.text()}`);
    }

    const data = (await res.json()) as AnthropicResponse;
    return this.convertResponse(data, model);
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("anthropic/", "");

    const systemMessages = request.messages.filter((m) => m.role === "system");
    const nonSystemMessages = request.messages.filter((m) => m.role !== "system");

    const body: Record<string, unknown> = {
      model,
      messages: nonSystemMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      max_tokens: request.max_tokens || 4096,
      stream: true,
    };

    if (systemMessages.length > 0) {
      body.system = systemMessages.map((m) => m.content).join("\n");
    }

    if (request.temperature !== undefined) {
      body.temperature = request.temperature;
    }

    const res = await fetch(`${this.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Anthropic stream error: ${res.status} ${await res.text()}`);
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let messageId = "";
    let modelName = model;
    let created = Math.floor(Date.now() / 1000);
    let messageDeltaReceived = false;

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
            const parsed = JSON.parse(data) as AnthropicSSEData;
            if (parsed.type === "message_start" && parsed.message) {
              messageId = parsed.message.id;
              modelName = parsed.message.model;
              yield {
                id: messageId,
                object: "chat.completion.chunk",
                created,
                model: modelName,
                choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }],
              };
            } else if (parsed.type === "content_block_delta" && parsed.delta?.text) {
              yield {
                id: messageId,
                object: "chat.completion.chunk",
                created,
                model: modelName,
                choices: [{ index: 0, delta: { content: parsed.delta.text }, finish_reason: null }],
              };
            } else if (parsed.type === "message_delta") {
              messageDeltaReceived = true;
              const finishReason = this.mapStopReason(parsed.delta as unknown as { stop_reason?: string });
              yield {
                id: messageId,
                object: "chat.completion.chunk",
                created,
                model: modelName,
                choices: [{ index: 0, delta: {}, finish_reason: finishReason }],
              };
            }
          } catch {
            // Skip unparseable chunks
          }
        }
      }
    }

    // Final chunk — only emit if message_delta didn't already provide finish_reason
    if (!messageDeltaReceived) {
      yield {
        id: messageId,
        object: "chat.completion.chunk",
        created,
        model: modelName,
        choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
      };
    }
  }

  async checkHealth(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: {
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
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

  private convertResponse(data: AnthropicResponse, model: string): ChatResponse {
    const contentText = data.content
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("\n");

    return {
      id: data.id,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: contentText },
          finish_reason: this.mapStopReason(data),
        },
      ],
      usage: {
        prompt_tokens: data.usage?.input_tokens || 0,
        completion_tokens: data.usage?.output_tokens || 0,
        total_tokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
    };
  }

  private mapStopReason(data: { stop_reason?: string | null }): ChatResponse["choices"][0]["finish_reason"] {
    switch (data.stop_reason) {
      case "end_turn":
        return "stop";
      case "max_tokens":
        return "length";
      case "tool_use":
        return "tool_calls";
      case "stop_sequence":
        return "stop";
      default:
        return null;
    }
  }
}
