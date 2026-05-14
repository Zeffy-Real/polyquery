import { Hono } from "hono";
import type { ChatRequest, ChatResponse, SmartRouteRequest } from "@polyquery/shared";
import { registry } from "../adapters/registry";
import { cacheService } from "../cache/index";
import { routerEngine } from "../core/router";
import { executeWithFallback } from "../core/fallback";
import { trackUsage, checkBudget } from "../services/usage-tracker";
import { calculateCost } from "../core/pricing";

export const gatewayRoutes = new Hono();

// GET /v1/models
gatewayRoutes.get("/models", (c) => {
  const apiKey = c.get("apiKey");
  const models = registry.getModels();

  // Enrich with budget info
  const budget = checkBudget(apiKey.projectId);

  return c.json({
    object: "list",
    data: models,
    budget: {
      used: budget.used,
      limit: budget.limit,
      withinBudget: budget.withinBudget,
    },
  });
});

// POST /v1/chat/completions — explicit routing
gatewayRoutes.post("/chat/completions", async (c) => {
  const apiKey = c.get("apiKey");
  const body = await c.req.json<ChatRequest>();

  if (!body.model || !body.messages?.length) {
    return c.json(
      { error: { message: "model and messages are required" } },
      400
    );
  }

  // Budget check
  const budget = checkBudget(apiKey.projectId);
  if (!budget.withinBudget) {
    return c.json(
      {
        error: {
          message: "Budget exceeded",
          used: budget.used,
          limit: budget.limit,
        },
      },
      429
    );
  }

  // Cache lookup
  const cached = await cacheService.lookup(body);
  if (cached.hit && cached.response) {
    return c.json({ ...cached.response, cache_hit: cached.level });
  }

  // Parse provider from model string (e.g. "openai/gpt-4o")
  const [provider, ...rest] = body.model.split("/");
  const _modelName = rest.join("/");

  const adapter = registry.get(provider);
  if (!adapter) {
    return c.json(
      { error: { message: `Unknown provider: ${provider}` } },
      400
    );
  }

  const start = Date.now();
  try {
    // If streaming, handle separately
    if (body.stream) {
      return handleStream(c, body, provider);
    }

    const result = await executeWithFallback(provider, body.model, body);
    const latencyMs = Date.now() - start;

    const promptTokens = result.response.usage?.prompt_tokens || 0;
    const completionTokens = result.response.usage?.completion_tokens || 0;
    const cost = calculateCost(
      result.usedModel,
      promptTokens,
      completionTokens
    );

    // Store in cache
    await cacheService.store(
      body,
      result.response,
      promptTokens + completionTokens,
      cost,
      result.usedModel
    );

    // Record metrics for smart routing
    routerEngine.record(result.usedModel, latencyMs, true);

    // Track usage
    trackUsage({
      apiKeyId: apiKey.id,
      projectId: apiKey.projectId,
      model: result.usedModel,
      provider: result.usedModel.split("/")[0],
      promptTokens,
      completionTokens,
      cost,
      latencyMs,
      cached: false,
      fallbackUsed: result.trace.length > 1,
      fallbackTrace: result.trace,
      status: "success",
      error: null,
    });

    return c.json(result.response);
  } catch (error: unknown) {
    const err = error as Error;
    const latencyMs = Date.now() - start;
    trackUsage({
      apiKeyId: apiKey.id,
      projectId: apiKey.projectId,
      model: body.model,
      provider,
      promptTokens: 0,
      completionTokens: 0,
      cost: 0,
      latencyMs,
      cached: false,
      fallbackUsed: true,
      fallbackTrace: [],
      status: "error",
      error: err.message,
    });
    return c.json({ error: { message: err.message } }, 500);
  }
});

// POST /v1/smart — intelligent routing
gatewayRoutes.post("/smart", async (c) => {
  const apiKey = c.get("apiKey");
  const body = await c.req.json<SmartRouteRequest>();

  if (!body.messages?.length) {
    return c.json({ error: { message: "messages is required" } }, 400);
  }

  const budget = checkBudget(apiKey.projectId);
  if (!budget.withinBudget) {
    return c.json({ error: { message: "Budget exceeded" } }, 429);
  }

  const ranked = routerEngine.smartRoute(body);
  if (ranked.length === 0) {
    return c.json({ error: { message: "No suitable model found" } }, 404);
  }

  const best = ranked[0];
  const start = Date.now();
  try {
    const chatReq: ChatRequest = {
      model: best.model,
      messages: body.messages,
    };

    const result = await executeWithFallback(
      best.providerName,
      chatReq.model,
      chatReq
    );
    const latencyMs = Date.now() - start;

    const promptTokens = result.response.usage?.prompt_tokens || 0;
    const completionTokens = result.response.usage?.completion_tokens || 0;
    const cost = calculateCost(
      result.usedModel,
      promptTokens,
      completionTokens
    );

    await cacheService.store(
      chatReq,
      result.response,
      promptTokens + completionTokens,
      cost,
      result.usedModel
    );

    routerEngine.record(result.usedModel, latencyMs, true);

    trackUsage({
      apiKeyId: apiKey.id,
      projectId: apiKey.projectId,
      model: result.usedModel,
      provider: result.usedModel.split("/")[0],
      promptTokens,
      completionTokens,
      cost,
      latencyMs,
      cached: false,
      fallbackUsed: result.trace.length > 1,
      fallbackTrace: result.trace,
      status: "success",
      error: null,
    });

    return c.json({
      ...result.response,
      route_info: {
        provider: best.providerName,
        model: best.model,
        scores: {
          cost: best.costScore,
          quality: best.qualityScore,
          latency: best.latencyScore,
          composite: best.compositeScore,
        },
        candidates: ranked.slice(0, 3),
      },
      fallback_trace: result.trace,
    });
  } catch (error: unknown) {
    const err = error as Error;
    const latencyMs = Date.now() - start;
    trackUsage({
      apiKeyId: apiKey.id,
      projectId: apiKey.projectId,
      model: best.model,
      provider: best.providerName,
      promptTokens: 0,
      completionTokens: 0,
      cost: 0,
      latencyMs,
      cached: false,
      fallbackUsed: true,
      fallbackTrace: [],
      status: "error",
      error: err.message,
    });
    return c.json({ error: { message: err.message } }, 500);
  }
});

// ---- Streaming helper ----

async function handleStream(
  c: any,
  request: ChatRequest,
  provider: string
): Promise<Response> {
  const adapter = registry.get(provider);
  if (!adapter) {
    return c.json(
      { error: { message: `Unknown provider: ${provider}` } },
      400
    );
  }

  const stream = adapter.stream(request);
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`)
          );
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (e: unknown) {
        const err = e as Error;
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ error: err.message })}\n\n`
          )
        );
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
