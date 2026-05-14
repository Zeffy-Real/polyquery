// ============================================================
// PolyQuery Shared Types
// ============================================================

// ---- Chat / LLM Types (OpenAI-compatible) ----

export type Role = "system" | "user" | "assistant" | "tool";

export interface ChatMessage {
  role: Role;
  content: string;
}

export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface Tool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  tools?: Tool[];
  tool_choice?: "auto" | "none" | { type: "function"; function: { name: string } };
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  stream?: boolean;
  stop?: string | string[];
  presence_penalty?: number;
  frequency_penalty?: number;
  user?: string;
}

export interface ChatResponse {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  choices: {
    index: number;
    message: ChatMessage;
    finish_reason: "stop" | "length" | "tool_calls" | "content_filter" | null;
  }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface ChatChunk {
  id: string;
  object: "chat.completion.chunk";
  created: number;
  model: string;
  choices: {
    index: number;
    delta: Partial<ChatMessage>;
    finish_reason: "stop" | "length" | "tool_calls" | "content_filter" | null;
  }[];
}

// ---- Health ----

export interface HealthStatus {
  status: "healthy" | "degraded" | "unhealthy";
  uptime: number;
  providers: Record<string, { available: boolean; latency_ms: number }>;
}

// ---- Model Adapter ----

export interface ProviderHealth {
  available: boolean;
  latency_ms: number;
  success_rate_1h: number;
  last_error?: string;
}

export interface ModelAdapter {
  readonly provider: string;
  readonly models: string[];
  chat(request: ChatRequest): Promise<ChatResponse>;
  stream(request: ChatRequest): AsyncGenerator<ChatChunk>;
  checkHealth(): Promise<ProviderHealth>;
}

// ---- Cache ----

export interface CacheEntry {
  key: string;
  response: ChatResponse;
  createdAt: number;
  ttl: number;
}

export interface SemanticCacheEntry {
  embedding: number[];
  request: ChatRequest;
  response: ChatResponse;
  createdAt: number;
  ttl: number;
  similarity: number;
}

// ---- Smart Routing ----

export interface SmartRouteRequest {
  messages: ChatMessage[];
  constraints?: {
    maxCost?: number;
    maxLatency?: number;
    requiredProviders?: ProviderName[];
    requiredModels?: string[];
  };
  taskType?: string;
  priority?: "cost" | "latency" | "quality" | "balanced";
}

export interface ModelScore {
  providerName: ProviderName;
  model: string;
  costScore: number;
  latencyScore: number;
  qualityScore: number;
  compositeScore: number;
}

export interface FallbackTrace {
  attempt: number;
  providerName: ProviderName;
  model: string;
  error?: string;
  latency_ms: number;
}

// ---- Provider ----

export type ProviderName = "openai" | "anthropic" | "google" | "openrouter" | "groq" | "ollama" | "deepseek";

export interface PricingConfig {
  inputPerMillion: number;
  outputPerMillion: number;
  cachedInputPerMillion?: number;
  currency: "USD";
}

// ---- Auth / RBAC ----

export type ScopeType = "global" | "organization" | "workspace" | "project";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
}

export type ApiKeyRole = "owner" | "admin" | "member" | "viewer" | "developer";

export interface ApiKey {
  id: string;
  keyHash: string;
  prefix: string;
  scope: {
    type: ScopeType;
    organizationId?: string;
    workspaceId?: string;
    projectId?: string;
  };
  role: ApiKeyRole;
  permissions: string[];
  enabled: boolean;
  lastUsedAt?: string;
  expiresAt?: string;
  createdAt: string;
}

// ---- Routing Rules ----

export interface RoutingRule {
  id: string;
  name: string;
  taskFilter: {
    keywords?: string[];
    regex?: string;
    category?: string;
  };
  modelConstraints: {
    allowedProviders?: ProviderName[];
    allowedModels?: string[];
    minQualityScore?: number;
    maxCostPerToken?: number;
  };
  fallbackChain: {
    providerName: ProviderName;
    model: string;
  }[];
  priority: number;
  enabled: boolean;
  scope?: {
    type: ScopeType;
    organizationId?: string;
    workspaceId?: string;
    projectId?: string;
  };
  createdAt: string;
  updatedAt: string;
}

// ---- Usage ----

export interface UsageRecord {
  id: string;
  organizationId: string;
  workspaceId?: string;
  projectId?: string;
  apiKeyId: string;
  providerName: ProviderName;
  model: string;
  requestTokens: number;
  responseTokens: number;
  totalTokens: number;
  costUsd: number;
  latencyMs: number;
  success: boolean;
  errorMessage?: string;
  timestamp: string;
}

// ---- Prompt Management ----

export interface Prompt {
  id: string;
  name: string;
  description?: string;
  tags: string[];
  template: string;
  variables: { name: string; required: boolean; defaultValue?: string }[];
  currentVersionId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromptVersion {
  id: string;
  promptId: string;
  version: number;
  template: string;
  changelog: string;
  createdAt: string;
}

export interface PromptABTest {
  id: string;
  promptId: string;
  versionA: string;
  versionB: string;
  trafficSplit: number; // 0.0 - 1.0, percentage to version B
  metrics: {
    versionA: { requests: number; avgTokens: number; avgLatency: number };
    versionB: { requests: number; avgTokens: number; avgLatency: number };
  };
  status: "running" | "paused" | "completed";
  startedAt: string;
  endedAt?: string;
}
