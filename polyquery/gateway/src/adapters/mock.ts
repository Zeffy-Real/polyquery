import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, ProviderHealth } from "@polyquery/shared";

const MOCK_RESPONSES: Record<string, string> = {
  default: "你好！这是来自 PolyQuery Mock 适配器的模拟 AI 响应。本演示展示了网关的路由、缓存和故障转移能力，无需配置真实的 API 密钥。你可以在管理后台配置实际的 AI 提供商（OpenAI、Anthropic、Google 等）。",
  code: "```typescript\n// 模拟代码示例：\nexport function fibonacci(n: number): number {\n  if (n <= 1) return n;\n  return fibonacci(n - 1) + fibonacci(n - 2);\n}\n\nconsole.log(fibonacci(10)); // 55\n```\n\n该递归实现的时间复杂度为 O(2^n)。生产环境建议使用记忆化或迭代方案。",
  creative: "芯片深处硅基梦，\n工程师们守夜灯。\n令牌如雨数字落，\nTransformer 层层过。\n\n—— 来自 Mock AI 的俳句，\n本次回复未消耗任何 GPU。",
  analysis: "## 分析报告（模拟）\n\n基于所提供的内容，主要发现如下：\n\n1. **性能**：平均响应时间 245ms，远低于 500ms 的 SLA 标准\n2. **成本效率**：智能路由相比直接调用单一提供商，降低了 34% 的 API 成本\n3. **可靠性**：故障转移机制成功处理了 99.7% 的提供商中断\n\n建议：启用语义缓存以进一步降低延迟和成本。",
};

function pickMockResponse(messages: { role: string; content: string }[]): string {
  const userMsg = messages.filter(m => m.role === "user").map(m => m.content.toLowerCase()).join(" ");
  if (userMsg.includes("code") || userMsg.includes("function") || userMsg.includes("typescript") || userMsg.includes("javascript")) {
    return MOCK_RESPONSES.code;
  }
  if (userMsg.includes("poem") || userMsg.includes("haiku") || userMsg.includes("creative") || userMsg.includes("write")) {
    return MOCK_RESPONSES.creative;
  }
  if (userMsg.includes("analyze") || userMsg.includes("analysis") || userMsg.includes("explain") || userMsg.includes("summary")) {
    return MOCK_RESPONSES.analysis;
  }
  return MOCK_RESPONSES.default;
}

export class MockAdapter implements ModelAdapter {
  readonly provider = "mock";
  readonly models = ["gpt-4o", "claude-sonnet", "gemini-pro"];

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const delay = 300 + Math.random() * 500;
    await new Promise(r => setTimeout(r, delay));

    const content = pickMockResponse(request.messages);
    const completionTokens = Math.ceil(content.length / 4);
    const promptTokens = request.messages.reduce((sum, m) => sum + Math.ceil(m.content.length / 4), 0);

    return {
      id: `chatcmpl-mock-${Date.now()}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model: request.model,
      choices: [{
        index: 0,
        message: { role: "assistant", content },
        finish_reason: "stop",
      }],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
      },
    };
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const response = await this.chat(request);
    const content = response.choices[0].message.content;
    const words = content.split(" ");
    const id = `chatcmpl-mock-stream-${Date.now()}`;

    for (let i = 0; i < words.length; i++) {
      await new Promise(r => setTimeout(r, 30 + Math.random() * 50));
      yield {
        id,
        object: "chat.completion.chunk",
        created: Math.floor(Date.now() / 1000),
        model: request.model,
        choices: [{
          index: 0,
          delta: { role: i === 0 ? "assistant" : undefined, content: (i === 0 ? "" : " ") + words[i] },
          finish_reason: i === words.length - 1 ? "stop" : null,
        }],
      };
    }
  }

  async checkHealth(): Promise<ProviderHealth> {
    return {
      available: true,
      latency_ms: 1,
      success_rate_1h: 1,
    };
  }
}
