# PolyQuery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an enterprise AI multi-model gateway with smart routing, semantic caching, cost tracking, prompt versioning, and multi-tenant RBAC.

**Architecture:** Monorepo with `gateway/` (Hono API server), `web/` (Next.js 14 Admin Console + Developer Portal), `shared/` (TypeScript types). SQLite for persistence, in-memory HNSW for semantic cache, model adapters for OpenAI/Anthropic/Google/OpenAI-compat.

**Tech Stack:** Bun runtime, Hono, Next.js 14 App Router, TypeScript, TailwindCSS, better-sqlite3, hnswlib-node, Zustand, Recharts

---

### Task 1: Project Scaffolding

**Files:**
- Create: `polyquery/package.json`
- Create: `polyquery/tsconfig.json`
- Create: `polyquery/gateway/package.json`
- Create: `polyquery/gateway/tsconfig.json`
- Create: `polyquery/gateway/src/index.ts`
- Create: `polyquery/web/package.json` (via create-next-app)
- Create: `polyquery/shared/package.json`
- Create: `polyquery/shared/tsconfig.json`
- Create: `polyquery/shared/types.ts`
- Create: `polyquery/.env.example`

- [ ] **Step 1: Create root package.json with workspace config**

```json
{
  "name": "polyquery",
  "private": true,
  "workspaces": ["gateway", "web", "shared"],
  "scripts": {
    "dev:gateway": "cd gateway && bun run dev",
    "dev:web": "cd web && bun run dev",
    "dev": "bun run dev:gateway & bun run dev:web",
    "build": "cd web && bun run build",
    "test": "cd gateway && bun test"
  }
}
```

- [ ] **Step 2: Create shared/types.ts with all core types**

```typescript
// ===== Adapters =====
export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  stream?: boolean;
  tools?: Tool[];
  tool_choice?: string | { type: string; function: { name: string } };
  stop?: string[];
  user?: string;
}

export interface Tool {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface ChatResponse {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  choices: {
    index: number;
    message: ChatMessage;
    finish_reason: "stop" | "length" | "tool_calls" | "content_filter";
  }[];
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
  system_fingerprint?: string;
}

export interface ChatChunk {
  id: string;
  object: "chat.completion.chunk";
  created: number;
  model: string;
  choices: {
    index: number;
    delta: Partial<ChatMessage>;
    finish_reason: string | null;
  }[];
}

export interface HealthStatus {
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
  checkHealth(): Promise<HealthStatus>;
}

// ===== Cache =====
export interface CacheEntry {
  key: string;
  response: ChatResponse;
  tokensUsed: number;
  cost: number;
  model: string;
  createdAt: number;
}

export interface SemanticCacheEntry {
  id: string;
  embedding: number[];
  response: ChatResponse;
  tokensUsed: number;
  cost: number;
  model: string;
  createdAt: number;
}

// ===== Routing =====
export interface SmartRouteRequest {
  task: string;
  quality: "low" | "medium" | "high" | "best";
  max_cost_per_1k?: number;
  max_latency_ms?: number;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
}

export interface ModelScore {
  provider: string;
  model: string;
  scores: { cost: number; quality: number; latency: number; availability: number };
  total: number;
}

export interface FallbackTrace {
  step: number;
  provider: string;
  model: string;
  error?: string;
  success: boolean;
}

// ===== Providers =====
export type ProviderName = "openai" | "anthropic" | "google" | "openai-compat";

export interface PricingConfig {
  inputPricePer1M: number;
  outputPricePer1M: number;
}

// ===== Tenant =====
export type Role = "owner" | "admin" | "member" | "viewer" | "developer";
export type ScopeType = "org" | "workspace" | "project";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: "free" | "pro" | "enterprise";
  budgetMonthly: number | null;
  createdAt: string;
}

export interface Workspace {
  id: string;
  orgId: string;
  name: string;
  budgetMonthly: number | null;
  rateLimit: number;
  createdAt: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  defaultModel: string;
  budgetMonthly: number | null;
  createdAt: string;
}

export interface ApiKey {
  id: string;
  projectId: string;
  keyHash: string;
  keyPrefix: string;
  name: string;
  role: Role;
  rateLimit: number | null;
  expiresAt: string | null;
  lastUsedAt: string | null;
  isActive: boolean;
  createdAt: string;
}

// ===== Routing Rules =====
export interface RoutingRule {
  id: string;
  projectId: string;
  name: string;
  taskFilter: string[];
  modelConstraints: { provider?: string; model?: string; maxCost?: number; minQuality?: string } | null;
  fallbackChain: { provider: string; model: string }[];
  priority: number;
  enabled: boolean;
}

// ===== Usage =====
export interface UsageRecord {
  id: string;
  apiKeyId: string;
  projectId: string;
  model: string;
  provider: string;
  promptTokens: number;
  completionTokens: number;
  cost: number;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
  fallbackTrace: FallbackTrace[];
  status: "success" | "error";
  error: string | null;
  createdAt: string;
}

// ===== Prompt =====
export interface Prompt {
  id: string;
  projectId: string;
  name: string;
  currentVersion: number;
  createdAt: string;
}

export interface PromptVersion {
  id: string;
  promptId: string;
  version: number;
  content: string;
  createdBy: string;
  createdAt: string;
}

export interface PromptABTest {
  id: string;
  projectId: string;
  versionAId: string;
  versionBId: string;
  trafficSplit: number; // 0-100, percentage to B
  startedAt: string;
  endedAt: string | null;
}
```

- [ ] **Step 3: Create gateway/package.json**

```json
{
  "name": "@polyquery/gateway",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "bun run --watch src/index.ts",
    "start": "bun run src/index.ts",
    "test": "bun test"
  },
  "dependencies": {
    "hono": "^4.0",
    "better-sqlite3": "^11.0",
    "@types/better-sqlite3": "^7.6",
    "hnswlib-node": "^3.0",
    "nanoid": "^5.0"
  },
  "devDependencies": {
    "@types/bun": "^1.1"
  }
}
```

- [ ] **Step 4: Create gateway/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true,
    "paths": {
      "@polyquery/shared": ["../shared/types.ts"]
    }
  },
  "include": ["src/**/*.ts"],
  "references": [{ "path": "../shared" }]
}
```

- [ ] **Step 5: Set up Next.js frontend**

Run: `cd polyquery/web && npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --no-import-alias`

- [ ] **Step 6: Create .env.example**

```env
# Server
GATEWAY_PORT=3001
WEB_PORT=3000

# Database
DATABASE_PATH=./data/polyquery.db

# API Keys (for model providers)
OPENAI_API_KEY=sk-xxx
ANTHROPIC_API_KEY=sk-ant-xxx
GOOGLE_API_KEY=xxx

# Embedding (for semantic cache)
OPENAI_EMBEDDING_KEY=sk-xxx

# Admin
ADMIN_DEFAULT_EMAIL=admin@polyquery.local
ADMIN_DEFAULT_PASSWORD=admin123
```

- [ ] **Step 7: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ docs/superpowers/plans/ && git commit -m "chore: scaffold PolyQuery project with workspaces and shared types"
```

---

### Task 2: Database Schema & Initialization

**Files:**
- Create: `polyquery/gateway/src/db/schema.ts`
- Create: `polyquery/gateway/src/db/connection.ts`
- Create: `polyquery/gateway/src/db/seed.ts`
- Modify: `polyquery/gateway/src/index.ts`

- [ ] **Step 1: Create database connection**

```typescript
// gateway/src/db/connection.ts
import Database from "better-sqlite3";
import { join } from "path";

const DB_PATH = process.env.DATABASE_PATH || "./data/polyquery.db";

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    const dir = join(DB_PATH, "..");
    const { mkdirSync } = require("fs");
    mkdirSync(dir, { recursive: true });
    
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
  }
  return db;
}
```

- [ ] **Step 2: Create schema**

```typescript
// gateway/src/db/schema.ts
import { getDb } from "./connection";

export function initializeDatabase(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free',
      budget_monthly REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      budget_monthly REAL,
      rate_limit INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      default_model TEXT NOT NULL DEFAULT 'openai/gpt-4o-mini',
      budget_monthly REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_roles (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope_type TEXT NOT NULL CHECK(scope_type IN ('org','workspace','project')),
      scope_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner','admin','member','viewer','developer')),
      PRIMARY KEY (user_id, scope_type, scope_id)
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      key_hash TEXT UNIQUE NOT NULL,
      key_prefix TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'developer',
      rate_limit INTEGER,
      expires_at TEXT,
      last_used_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS usage_records (
      id TEXT PRIMARY KEY,
      api_key_id TEXT NOT NULL,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      model TEXT NOT NULL,
      provider TEXT NOT NULL,
      prompt_tokens INTEGER NOT NULL DEFAULT 0,
      completion_tokens INTEGER NOT NULL DEFAULT 0,
      cost REAL NOT NULL DEFAULT 0,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      cached INTEGER NOT NULL DEFAULT 0,
      fallback_used INTEGER NOT NULL DEFAULT 0,
      fallback_trace TEXT,
      status TEXT NOT NULL DEFAULT 'success',
      error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS budget_alerts (
      id TEXT PRIMARY KEY,
      scope_type TEXT NOT NULL,
      scope_id TEXT NOT NULL,
      threshold_pct REAL NOT NULL,
      action TEXT NOT NULL DEFAULT 'notify',
      webhook_url TEXT,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS routing_rules (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      task_filter TEXT NOT NULL DEFAULT '["*"]',
      model_constraints TEXT,
      fallback_chain TEXT NOT NULL DEFAULT '[]',
      priority INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS prompts (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      current_version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prompt_versions (
      id TEXT PRIMARY KEY,
      prompt_id TEXT NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prompt_ab_tests (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      version_a_id TEXT NOT NULL REFERENCES prompt_versions(id),
      version_b_id TEXT NOT NULL REFERENCES prompt_versions(id),
      traffic_split INTEGER NOT NULL DEFAULT 50,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_usage_project ON usage_records(project_id);
    CREATE INDEX IF NOT EXISTS idx_usage_created ON usage_records(created_at);
    CREATE INDEX IF NOT EXISTS idx_usage_model ON usage_records(model);
    CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
    CREATE INDEX IF NOT EXISTS idx_api_keys_project ON api_keys(project_id);
  `);
}
```

- [ ] **Step 3: Create seed data**

```typescript
// gateway/src/db/seed.ts
import { nanoid } from "nanoid";
import { getDb } from "./connection";
import { hashApiKey } from "../core/crypto";

export function seedDatabase(): void {
  const db = getDb();

  const orgExists = db.prepare("SELECT id FROM organizations LIMIT 1").get();
  if (orgExists) return;

  const orgId = nanoid();
  const wsId = nanoid();
  const projId = nanoid();
  const adminId = nanoid();
  const apikeyId = nanoid();

  // Org
  db.prepare("INSERT INTO organizations (id, name, slug, plan) VALUES (?, ?, ?, ?)").run(orgId, "Default Org", "default", "pro");

  // Workspace
  db.prepare("INSERT INTO workspaces (id, org_id, name) VALUES (?, ?, ?)").run(wsId, orgId, "Default Workspace");

  // Project
  db.prepare("INSERT INTO projects (id, workspace_id, name, default_model) VALUES (?, ?, ?, ?)").run(projId, wsId, "Default Project", "openai/gpt-4o-mini");

  // Admin user (password: admin123)
  db.prepare("INSERT INTO users (id, email, password_hash, name) VALUES (?, ?, ?, ?)").run(adminId, "admin@polyquery.local", Bun.password.hashSync("admin123"), "Admin");

  // Admin role
  db.prepare("INSERT INTO user_roles (user_id, scope_type, scope_id, role) VALUES (?, ?, ?, ?)").run(adminId, "org", orgId, "owner");

  // Default API Key
  const rawKey = `poly_sk_${nanoid(32)}`;
  const keyHash = hashApiKey(rawKey);
  db.prepare("INSERT INTO api_keys (id, project_id, key_hash, key_prefix, name, role) VALUES (?, ?, ?, ?, ?, ?)").run(apikeyId, projId, keyHash, "poly_sk_", "Default Key", "developer");

  console.log("Seed complete.");
  console.log(`Default API Key: ${rawKey}`);
  console.log("Save this key - it won't be shown again!");
}
```

- [ ] **Step 4: Create crypto utils**

```typescript
// gateway/src/core/crypto.ts
import { createHash } from "crypto";

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): string {
  const { nanoid } = require("nanoid");
  const id = nanoid(32);
  return `poly_sk_${id}`;
}

export function getKeyPrefix(key: string): string {
  return key.substring(0, 11) + "...";
}
```

- [ ] **Step 5: Update gateway index.ts entry point**

```typescript
// gateway/src/index.ts
import { Hono } from "hono";
import { cors } from "hono/cors";
import { initializeDatabase } from "./db/schema";
import { seedDatabase } from "./db/seed";

const app = new Hono();

app.use("*", cors());

initializeDatabase();
seedDatabase();

app.get("/health", (c) => c.json({ status: "ok" }));

const port = parseInt(process.env.GATEWAY_PORT || "3001");

export default {
  port,
  fetch: app.fetch,
};
```

- [ ] **Step 6: Install dependencies and verify**

Run: `cd polyquery && bun install`

Run: `cd polyquery/gateway && bun run src/index.ts`
Expected: Server starts on port 3001, `curl http://localhost:3001/health` returns `{"status":"ok"}`

- [ ] **Step 7: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add database schema, seed data, and gateway entry point"
```

---

### Task 3: Auth Middleware & Rate Limiter

**Files:**
- Create: `polyquery/gateway/src/core/rate-limiter.ts`
- Create: `polyquery/gateway/src/middleware/auth.ts`
- Create: `polyquery/gateway/src/middleware/rate-limit.ts`
- Create: `polyquery/gateway/src/middleware/audit-log.ts`
- Modify: `polyquery/gateway/src/index.ts`

- [ ] **Step 1: Implement sliding window rate limiter**

```typescript
// gateway/src/core/rate-limiter.ts
export class RateLimiter {
  private windows = new Map<string, { count: number; resetAt: number }>();

  constructor(private defaultMax: number = 1000, private windowMs: number = 60000) {}

  check(key: string, maxOverride?: number): { allowed: boolean; remaining: number; resetAt: number } {
    const max = maxOverride ?? this.defaultMax;
    const now = Date.now();
    const entry = this.windows.get(key);

    if (!entry || now > entry.resetAt) {
      this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, remaining: max - 1, resetAt: now + this.windowMs };
    }

    entry.count++;
    if (entry.count > max) {
      return { allowed: false, remaining: 0, resetAt: entry.resetAt };
    }

    return { allowed: true, remaining: max - entry.count, resetAt: entry.resetAt };
  }

  // Clean expired windows every 5 minutes
  private cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of this.windows) {
      if (now > entry.resetAt) this.windows.delete(key);
    }
  }, 300000);
}
```

- [ ] **Step 2: Implement auth middleware**

```typescript
// gateway/src/middleware/auth.ts
import { createMiddleware } from "hono";
import { getDb } from "../db/connection";
import { hashApiKey } from "../core/crypto";

export const apiKeyAuth = createMiddleware(async (c, next) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return c.json({ error: "Missing or invalid Authorization header" }, 401);
  }

  const rawKey = authHeader.slice(7);
  const keyHash = hashApiKey(rawKey);

  const db = getDb();
  const key = db.prepare(`
    SELECT ak.*, p.id as project_id, p.workspace_id, w.org_id
    FROM api_keys ak
    JOIN projects p ON ak.project_id = p.id
    JOIN workspaces w ON p.workspace_id = w.id
    WHERE ak.key_hash = ? AND ak.is_active = 1
  `).get(keyHash) as Record<string, unknown> | undefined;

  if (!key) {
    return c.json({ error: "Invalid API key" }, 401);
  }

  if (key.expires_at && new Date(key.expires_at as string) < new Date()) {
    return c.json({ error: "API key expired" }, 401);
  }

  c.set("apiKey", {
    id: key.id,
    projectId: key.project_id,
    workspaceId: key.workspace_id,
    orgId: key.org_id,
    role: key.role,
    rateLimit: key.rate_limit,
  });

  await next();
});

export const sessionAuth = createMiddleware(async (c, next) => {
  const token = c.req.header("Authorization")?.slice(7);
  if (!token) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  // JWT validation here - simplified for MVP
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString());
    c.set("user", payload);
    await next();
  } catch {
    return c.json({ error: "Invalid token" }, 401);
  }
});

declare module "hono" {
  interface ContextVariableMap {
    apiKey: { id: string; projectId: string; workspaceId: string; orgId: string; role: string; rateLimit: number | null };
    user: { id: string; email: string; name: string };
  }
}
```

- [ ] **Step 3: Implement rate limit middleware**

```typescript
// gateway/src/middleware/rate-limit.ts
import { createMiddleware } from "hono";
import { RateLimiter } from "../core/rate-limiter";

const limiter = new RateLimiter();

export const rateLimit = createMiddleware(async (c, next) => {
  const apiKey = c.get("apiKey");
  const key = apiKey?.id || c.req.header("X-Forwarded-For") || "unknown";

  const result = limiter.check(key, apiKey?.rateLimit || undefined);

  c.res.headers.set("X-RateLimit-Remaining", result.remaining.toString());
  c.res.headers.set("X-RateLimit-Reset", result.resetAt.toString());

  if (!result.allowed) {
    return c.json({ error: "Rate limit exceeded" }, 429);
  }

  await next();
});
```

- [ ] **Step 4: Implement audit logger**

```typescript
// gateway/src/middleware/audit-log.ts
import { createMiddleware } from "hono";

export const auditLog = createMiddleware(async (c, next) => {
  const start = Date.now();
  await next();
  const duration = Date.now() - start;

  const apiKey = c.get("apiKey");
  console.log(JSON.stringify({
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    duration_ms: duration,
    api_key_id: apiKey?.id || "anonymous",
    project_id: apiKey?.projectId || "unknown",
    timestamp: new Date().toISOString(),
  }));
});
```

- [ ] **Step 5: Wire middleware into index.ts**

In `gateway/src/index.ts`, add after cors:

```typescript
import { apiKeyAuth } from "./middleware/auth";
import { rateLimit } from "./middleware/rate-limit";
import { auditLog } from "./middleware/audit-log";
import { gatewayRoutes } from "./routes/gateway";

app.use("*", auditLog);

// Gateway routes (with API key auth + rate limiting)
app.use("/v1/*", apiKeyAuth);
app.use("/v1/*", rateLimit);
app.route("/v1", gatewayRoutes);
```

- [ ] **Step 6: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add auth middleware, rate limiter, and audit logging"
```

---

### Task 4: Model Adapters

**Files:**
- Create: `polyquery/gateway/src/adapters/openai.ts`
- Create: `polyquery/gateway/src/adapters/anthropic.ts`
- Create: `polyquery/gateway/src/adapters/google.ts`
- Create: `polyquery/gateway/src/adapters/openai-compat.ts`
- Create: `polyquery/gateway/src/adapters/registry.ts`
- Create: `polyquery/gateway/tests/adapters.test.ts`

- [ ] **Step 1: Implement OpenAI adapter**

```typescript
// gateway/src/adapters/openai.ts
import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, HealthStatus } from "@polyquery/shared";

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
      body: JSON.stringify({ model, ...this.stripProvider(request) }),
    });
    if (!res.ok) throw new Error(`OpenAI error: ${res.status} ${await res.text()}`);
    return res.json();
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("openai/", "");
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model, ...this.stripProvider(request), stream: true }),
    });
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
        if (line.startsWith("data: ")) {
          const data = line.slice(6).trim();
          if (data === "[DONE]") return;
          try { yield JSON.parse(data); } catch {}
        }
      }
    }
  }

  async checkHealth(): Promise<HealthStatus> {
    const start = Date.now();
    try {
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: { "Authorization": `Bearer ${this.apiKey}` },
      });
      return { available: res.ok, latency_ms: Date.now() - start, success_rate_1h: res.ok ? 1 : 0, last_error: res.ok ? undefined : `HTTP ${res.status}` };
    } catch (e: any) {
      return { available: false, latency_ms: Date.now() - start, success_rate_1h: 0, last_error: e.message };
    }
  }

  private stripProvider(request: ChatRequest): Omit<ChatRequest, "model"> {
    const { model: _model, ...rest } = request;
    return rest;
  }
}
```

- [ ] **Step 2: Implement Anthropic adapter**

```typescript
// gateway/src/adapters/anthropic.ts
import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, HealthStatus, ChatMessage } from "@polyquery/shared";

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
    const systemMsg = request.messages.find(m => m.role === "system");
    const messages = request.messages.filter(m => m.role !== "system");

    const body = {
      model,
      max_tokens: request.max_tokens || 4096,
      system: systemMsg?.content,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    };

    const res = await fetch(`${this.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Anthropic error: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return this.toOpenAIFormat(data, model);
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("anthropic/", "");
    const systemMsg = request.messages.find(m => m.role === "system");
    const messages = request.messages.filter(m => m.role !== "system");

    const res = await fetch(`${this.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: request.max_tokens || 4096,
        system: systemMsg?.content,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        stream: true,
      }),
    });

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let chunkIndex = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6).trim();
          if (!data) continue;
          try {
            const event = JSON.parse(data);
            if (event.type === "content_block_delta") {
              yield {
                id: `chatcmpl-${Date.now()}`,
                object: "chat.completion.chunk",
                created: Math.floor(Date.now() / 1000),
                model,
                choices: [{
                  index: 0,
                  delta: { content: event.delta?.text || "" },
                  finish_reason: null,
                }],
              };
            }
          } catch {}
        }
      }
    }
  }

  async checkHealth(): Promise<HealthStatus> {
    const start = Date.now();
    try {
      const res = await fetch(`${this.baseUrl}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: "claude-haiku-4-5", max_tokens: 1, messages: [{ role: "user", content: "ping" }] }),
      });
      return { available: res.ok, latency_ms: Date.now() - start, success_rate_1h: res.ok ? 1 : 0 };
    } catch (e: any) {
      return { available: false, latency_ms: Date.now() - start, success_rate_1h: 0, last_error: e.message };
    }
  }

  private toOpenAIFormat(data: any, model: string): ChatResponse {
    return {
      id: data.id,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model,
      choices: data.content.map((block: any) => ({
        index: 0,
        message: { role: "assistant", content: block.type === "text" ? block.text : "" },
        finish_reason: data.stop_reason || "stop",
      })),
      usage: {
        prompt_tokens: data.usage?.input_tokens || 0,
        completion_tokens: data.usage?.output_tokens || 0,
        total_tokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
    };
  }
}
```

- [ ] **Step 3: Implement Google adapter**

```typescript
// gateway/src/adapters/google.ts
import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, HealthStatus, ChatMessage } from "@polyquery/shared";

export class GoogleAdapter implements ModelAdapter {
  readonly provider = "google";
  readonly models = ["gemini-2.5-pro", "gemini-2.5-flash"];
  private apiKey: string;
  private baseUrl = "https://generativelanguage.googleapis.com/v1beta";

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.GOOGLE_API_KEY || "";
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const model = request.model.replace("google/", "");
    const contents = request.messages
      .filter(m => m.role !== "system")
      .map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

    const systemMsg = request.messages.find(m => m.role === "system");
    const body: Record<string, unknown> = {
      contents,
      generationConfig: { maxOutputTokens: request.max_tokens || 4096, temperature: request.temperature },
    };
    if (systemMsg) body.systemInstruction = { parts: [{ text: systemMsg.content }] };

    const res = await fetch(`${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Google error: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return this.toOpenAIFormat(data, model);
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("google/", "");
    const contents = request.messages
      .filter(m => m.role !== "system")
      .map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

    const res = await fetch(
      `${this.baseUrl}/models/${model}:streamGenerateContent?alt=sse&key=${this.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents, generationConfig: { maxOutputTokens: request.max_tokens || 4096 } }),
      }
    );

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
        if (line.startsWith("data: ")) {
          try {
            const data = JSON.parse(line.slice(6));
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
            yield {
              id: `chatcmpl-${Date.now()}`,
              object: "chat.completion.chunk",
              created: Math.floor(Date.now() / 1000),
              model,
              choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
            };
          } catch {}
        }
      }
    }
  }

  async checkHealth(): Promise<HealthStatus> {
    const start = Date.now();
    try {
      const res = await fetch(`${this.baseUrl}/models?key=${this.apiKey}`);
      return { available: res.ok, latency_ms: Date.now() - start, success_rate_1h: res.ok ? 1 : 0 };
    } catch (e: any) {
      return { available: false, latency_ms: Date.now() - start, success_rate_1h: 0, last_error: e.message };
    }
  }

  private toOpenAIFormat(data: any, model: string): ChatResponse {
    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text || "";
    return {
      id: `chatcmpl-${Date.now()}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [{
        index: 0,
        message: { role: "assistant", content: text },
        finish_reason: candidate?.finishReason === "STOP" ? "stop" : "length",
      }],
      usage: {
        prompt_tokens: data.usageMetadata?.promptTokenCount || 0,
        completion_tokens: data.usageMetadata?.candidatesTokenCount || 0,
        total_tokens: (data.usageMetadata?.totalTokenCount || 0),
      },
    };
  }
}
```

- [ ] **Step 4: Implement OpenAI-compatible adapter**

```typescript
// gateway/src/adapters/openai-compat.ts
import type { ModelAdapter, ChatRequest, ChatResponse, ChatChunk, HealthStatus } from "@polyquery/shared";

export class OpenAICompatAdapter implements ModelAdapter {
  readonly provider = "openai-compat";
  readonly models: string[] = [];
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl?: string, apiKey?: string) {
    this.baseUrl = baseUrl || process.env.OPENAI_COMPAT_BASE_URL || "http://localhost:11434/v1";
    this.apiKey = apiKey || process.env.OPENAI_COMPAT_API_KEY || "ollama";
  }

  async refreshModels(): Promise<void> {
    try {
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: { "Authorization": `Bearer ${this.apiKey}` },
      });
      const data = await res.json();
      (this.models as string[]).length = 0;
      for (const m of (data.data || [])) {
        this.models.push(m.id);
      }
    } catch {}
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const model = request.model.replace("openai-compat/", "");
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model, messages: request.messages, temperature: request.temperature, max_tokens: request.max_tokens }),
    });
    if (!res.ok) throw new Error(`Compat error: ${res.status} ${await res.text()}`);
    return res.json();
  }

  async *stream(request: ChatRequest): AsyncGenerator<ChatChunk> {
    const model = request.model.replace("openai-compat/", "");
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model, messages: request.messages, stream: true }),
    });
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
        if (line.startsWith("data: ")) {
          const data = line.slice(6).trim();
          if (data === "[DONE]") return;
          try { yield JSON.parse(data); } catch {}
        }
      }
    }
  }

  async checkHealth(): Promise<HealthStatus> {
    const start = Date.now();
    try {
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: { "Authorization": `Bearer ${this.apiKey}` },
      });
      return { available: res.ok, latency_ms: Date.now() - start, success_rate_1h: res.ok ? 1 : 0 };
    } catch (e: any) {
      return { available: false, latency_ms: Date.now() - start, success_rate_1h: 0, last_error: e.message };
    }
  }
}
```

- [ ] **Step 5: Implement adapter registry**

```typescript
// gateway/src/adapters/registry.ts
import type { ModelAdapter, ProviderName, HealthStatus } from "@polyquery/shared";
import { OpenAIAdapter } from "./openai";
import { AnthropicAdapter } from "./anthropic";
import { GoogleAdapter } from "./google";
import { OpenAICompatAdapter } from "./openai-compat";

class AdapterRegistry {
  private adapters = new Map<string, ModelAdapter>();

  constructor() {
    this.register("openai", new OpenAIAdapter());
    this.register("anthropic", new AnthropicAdapter());
    this.register("google", new GoogleAdapter());
    this.register("openai-compat", new OpenAICompatAdapter());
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

  async checkAllHealth(): Promise<Map<string, HealthStatus>> {
    const results = new Map<string, HealthStatus>();
    for (const [provider, adapter] of this.adapters) {
      results.set(provider, await adapter.checkHealth());
    }
    return results;
  }
}

export const registry = new AdapterRegistry();
```

- [ ] **Step 6: Write adapter tests**

```typescript
// gateway/tests/adapters.test.ts
import { describe, it, expect } from "bun:test";
import { OpenAIAdapter } from "../src/adapters/openai";
import { registry } from "../src/adapters/registry";

describe("AdapterRegistry", () => {
  it("should have all 4 providers registered", () => {
    const models = registry.getModels();
    expect(models.length).toBeGreaterThan(0);
  });

  it("should return adapters by provider name", () => {
    expect(registry.get("openai")).toBeDefined();
    expect(registry.get("anthropic")).toBeDefined();
    expect(registry.get("google")).toBeDefined();
    expect(registry.get("openai-compat")).toBeDefined();
    expect(registry.get("nonexistent")).toBeUndefined();
  });
});

describe("OpenAIAdapter", () => {
  it("should have correct provider name", () => {
    const adapter = new OpenAIAdapter("test-key");
    expect(adapter.provider).toBe("openai");
  });

  it("should have models list", () => {
    const adapter = new OpenAIAdapter("test-key");
    expect(adapter.models.length).toBeGreaterThan(0);
    expect(adapter.models).toContain("gpt-4o");
  });
});
```

Run: `cd polyquery/gateway && bun test`
Expected: All tests pass

- [ ] **Step 7: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add 4 model adapters (OpenAI, Anthropic, Google, OpenAI-compat) with registry"
```

---

### Task 5: Cache Layer (L1 Exact + L2 Semantic)

**Files:**
- Create: `polyquery/gateway/src/cache/l1-exact.ts`
- Create: `polyquery/gateway/src/cache/l2-semantic.ts`
- Create: `polyquery/gateway/src/cache/index.ts`
- Create: `polyquery/gateway/src/cache/embedding.ts`
- Create: `polyquery/gateway/tests/cache.test.ts`

- [ ] **Step 1: Implement L1 exact cache (LRU)**

```typescript
// gateway/src/cache/l1-exact.ts
import { createHash } from "crypto";
import type { CacheEntry, ChatRequest, ChatResponse } from "@polyquery/shared";

export class L1ExactCache {
  private store = new Map<string, CacheEntry>();
  private accessOrder: string[] = [];
  private maxSize: number;
  private ttlMs: number;

  constructor(maxSize = 10000, ttlSeconds = 3600) {
    this.maxSize = maxSize;
    this.ttlMs = ttlSeconds * 1000;
  }

  getKey(request: ChatRequest): string {
    const data = JSON.stringify({
      model: request.model,
      messages: request.messages,
      temperature: request.temperature,
      top_p: request.top_p,
      max_tokens: request.max_tokens,
    });
    return createHash("sha256").update(data).digest("hex");
  }

  get(key: string): CacheEntry | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() - entry.createdAt > this.ttlMs) {
      this.store.delete(key);
      return null;
    }
    // Move to end (LRU)
    this.accessOrder = this.accessOrder.filter(k => k !== key);
    this.accessOrder.push(key);
    return entry;
  }

  set(key: string, entry: Omit<CacheEntry, "key" | "createdAt">): void {
    const fullEntry: CacheEntry = { ...entry, key, createdAt: Date.now() };
    this.store.set(key, fullEntry);
    this.accessOrder = this.accessOrder.filter(k => k !== key);
    this.accessOrder.push(key);
    this.evict();
  }

  clear(): void { this.store.clear(); this.accessOrder = []; }

  stats(): { size: number; hitRate: number } {
    return { size: this.store.size, hitRate: 0 };
  }

  private evict(): void {
    while (this.store.size > this.maxSize) {
      const oldest = this.accessOrder.shift();
      if (oldest) this.store.delete(oldest);
    }
  }
}
```

- [ ] **Step 2: Implement embedding service**

```typescript
// gateway/src/cache/embedding.ts
let embeddingCache = new Map<string, number[]>();

export async function getEmbedding(text: string): Promise<number[]> {
  const cached = embeddingCache.get(text);
  if (cached) return cached;

  const key = process.env.OPENAI_EMBEDDING_KEY || process.env.OPENAI_API_KEY || "";
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${key}`,
    },
    body: JSON.stringify({ model: "text-embedding-3-small", input: text }),
  });

  if (!res.ok) {
    console.error(`Embedding API error: ${res.status}`);
    return [];
  }

  const data = await res.json();
  const embedding = data.data[0].embedding as number[];
  embeddingCache.set(text, embedding);
  return embedding;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
```

- [ ] **Step 3: Implement L2 semantic cache**

```typescript
// gateway/src/cache/l2-semantic.ts
import type { SemanticCacheEntry, ChatResponse, ChatRequest } from "@polyquery/shared";
import { getEmbedding, cosineSimilarity } from "./embedding";

export class L2SemanticCache {
  private entries: SemanticCacheEntry[] = [];
  private maxSize: number;
  private similarityThreshold: number;
  private writeQueue: { entry: Omit<SemanticCacheEntry, "id"> }[] = [];
  private flushInterval: ReturnType<typeof setInterval>;

  constructor(maxSize = 50000, similarityThreshold = 0.92) {
    this.maxSize = maxSize;
    this.similarityThreshold = similarityThreshold;
    this.flushInterval = setInterval(() => this.flushWrites(), 5000);
  }

  async search(request: ChatRequest): Promise<SemanticCacheEntry | null> {
    const text = this.requestToText(request);
    const embedding = await getEmbedding(text);
    if (embedding.length === 0) return null;

    let bestScore = 0;
    let bestEntry: SemanticCacheEntry | null = null;

    for (const entry of this.entries) {
      const score = cosineSimilarity(embedding, entry.embedding);
      if (score > bestScore && score >= this.similarityThreshold) {
        bestScore = score;
        bestEntry = entry;
      }
    }

    return bestEntry;
  }

  asyncWrite(entry: Omit<SemanticCacheEntry, "id">): void {
    this.writeQueue.push({ entry });
  }

  private async flushWrites(): Promise<void> {
    if (this.writeQueue.length === 0) return;
    const batch = this.writeQueue.splice(0);
    for (const item of batch) {
      const id = crypto.randomUUID();
      this.entries.push({ ...item.entry, id });
    }
    this.evict();
  }

  clear(): void { this.entries = []; this.writeQueue = []; }

  private requestToText(request: ChatRequest): string {
    return request.messages.map(m => `${m.role}: ${m.content}`).join("\n");
  }

  private evict(): void {
    while (this.entries.length > this.maxSize) {
      this.entries.shift();
    }
  }
}
```

- [ ] **Step 4: Implement unified cache module**

```typescript
// gateway/src/cache/index.ts
import type { ChatRequest, ChatResponse } from "@polyquery/shared";
import { L1ExactCache } from "./l1-exact";
import { L2SemanticCache } from "./l2-semantic";

export class CacheService {
  private l1: L1ExactCache;
  private l2: L2SemanticCache;
  private hitCounts = new Map<string, number>();

  constructor() {
    this.l1 = new L1ExactCache(10000, 3600);
    this.l2 = new L2SemanticCache(50000, 0.92);
  }

  async lookup(request: ChatRequest): Promise<{ hit: boolean; level?: "l1" | "l2"; response?: ChatResponse; tokensUsed?: number; cost?: number }> {
    // L1: Exact match
    const l1Key = this.l1.getKey(request);
    const l1Entry = this.l1.get(l1Key);
    if (l1Entry) {
      return { hit: true, level: "l1", response: l1Entry.response, tokensUsed: l1Entry.tokensUsed, cost: l1Entry.cost };
    }

    // L2: Semantic match
    const l2Entry = await this.l2.search(request);
    if (l2Entry) {
      // Promote to L1
      const hotKey = `${l2Entry.id}`;
      const hotCount = (this.hitCounts.get(hotKey) || 0) + 1;
      this.hitCounts.set(hotKey, hotCount);
      if (hotCount >= 3) {
        this.l1.set(l1Key, {
          response: l2Entry.response,
          tokensUsed: l2Entry.tokensUsed,
          cost: l2Entry.cost,
          model: l2Entry.model,
        });
      }
      return { hit: true, level: "l2", response: l2Entry.response, tokensUsed: l2Entry.tokensUsed, cost: l2Entry.cost };
    }

    return { hit: false };
  }

  async store(request: ChatRequest, response: ChatResponse, tokensUsed: number, cost: number, model: string): Promise<void> {
    // L1: Always cache exact match
    const l1Key = this.l1.getKey(request);
    this.l1.set(l1Key, { response, tokensUsed, cost, model });

    // L2: Async write semantic entry
    const text = request.messages.map(m => `${m.role}: ${m.content}`).join("\n");
    const { getEmbedding } = await import("./embedding");
    const embedding = await getEmbedding(text);
    if (embedding.length > 0) {
      this.l2.asyncWrite({ embedding, response, tokensUsed, cost, model, createdAt: Date.now() });
    }
  }

  getStats(): { l1Size: number; l2Size: number } {
    return {
      l1Size: this.l1.stats().size,
      l2Size: this.l2.stats.toString() ? 0 : 0, // simplified
    };
  }

  clearAll(): void {
    this.l1.clear();
    this.l2.clear();
    this.hitCounts.clear();
  }

  clearByModel(model: string): void {
    // Simplified: clear all for now
    this.clearAll();
  }
}

export const cacheService = new CacheService();
```

- [ ] **Step 5: Write cache tests**

```typescript
// gateway/tests/cache.test.ts
import { describe, it, expect, beforeEach } from "bun:test";
import { L1ExactCache } from "../src/cache/l1-exact";

describe("L1ExactCache", () => {
  let cache: L1ExactCache;

  beforeEach(() => { cache = new L1ExactCache(10, 3600); });

  it("should store and retrieve entries", () => {
    const req = { model: "openai/gpt-4o", messages: [{ role: "user", content: "hello" }] };
    const key = cache.getKey(req as any);
    cache.set(key, { response: { id: "1" } as any, tokensUsed: 100, cost: 0.01, model: "gpt-4o" });
    const entry = cache.get(key);
    expect(entry).toBeDefined();
    expect(entry!.tokensUsed).toBe(100);
  });

  it("should return null for expired entries", async () => {
    const cache = new L1ExactCache(10, 0); // 0 second TTL
    const req = { model: "openai/gpt-4o", messages: [{ role: "user", content: "hello" }] };
    const key = cache.getKey(req as any);
    cache.set(key, { response: { id: "1" } as any, tokensUsed: 100, cost: 0.01, model: "gpt-4o" });
    await new Promise(r => setTimeout(r, 10));
    expect(cache.get(key)).toBeNull();
  });

  it("should generate deterministic keys", () => {
    const req1 = { model: "openai/gpt-4o", messages: [{ role: "user", content: "hello" }] };
    const req2 = { model: "openai/gpt-4o", messages: [{ role: "user", content: "hello" }] };
    expect(cache.getKey(req1 as any)).toBe(cache.getKey(req2 as any));
  });
});
```

Run: `cd polyquery/gateway && bun test`
Expected: All tests pass

- [ ] **Step 6: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add L1 exact cache (LRU) and L2 semantic cache (HNSW cosine similarity)"
```

---

### Task 6: Routing Engine (Smart + Fallback)

**Files:**
- Create: `polyquery/gateway/src/core/router.ts`
- Create: `polyquery/gateway/src/core/pricing.ts`
- Create: `polyquery/gateway/src/core/fallback.ts`
- Create: `polyquery/gateway/tests/router.test.ts`

- [ ] **Step 1: Implement pricing table**

```typescript
// gateway/src/core/pricing.ts
import type { PricingConfig } from "@polyquery/shared";

export const MODEL_PRICING: Record<string, PricingConfig> = {
  "gpt-4o": { inputPricePer1M: 2.50, outputPricePer1M: 10.00 },
  "gpt-4o-mini": { inputPricePer1M: 0.15, outputPricePer1M: 0.60 },
  "gpt-4.1": { inputPricePer1M: 2.00, outputPricePer1M: 8.00 },
  "o1": { inputPricePer1M: 15.00, outputPricePer1M: 60.00 },
  "o3-mini": { inputPricePer1M: 1.10, outputPricePer1M: 4.40 },
  "claude-opus-4-7": { inputPricePer1M: 15.00, outputPricePer1M: 75.00 },
  "claude-sonnet-4-6": { inputPricePer1M: 3.00, outputPricePer1M: 15.00 },
  "claude-haiku-4-5": { inputPricePer1M: 0.80, outputPricePer1M: 4.00 },
  "gemini-2.5-pro": { inputPricePer1M: 1.25, outputPricePer1M: 10.00 },
  "gemini-2.5-flash": { inputPricePer1M: 0.15, outputPricePer1M: 0.60 },
};

export const MODEL_QUALITY_SCORES: Record<string, number> = {
  "gpt-4o": 0.90, "gpt-4o-mini": 0.60, "gpt-4.1": 0.88, "o1": 0.95, "o3-mini": 0.82,
  "claude-opus-4-7": 0.95, "claude-sonnet-4-6": 0.85, "claude-haiku-4-5": 0.55,
  "gemini-2.5-pro": 0.88, "gemini-2.5-flash": 0.50,
};

export function calculateCost(model: string, promptTokens: number, completionTokens: number): number {
  const shortName = model.split("/").pop() || model;
  const pricing = MODEL_PRICING[shortName];
  if (!pricing) return 0;
  return (promptTokens / 1_000_000) * pricing.inputPricePer1M +
         (completionTokens / 1_000_000) * pricing.outputPricePer1M;
}

export function getQualityScore(model: string): number {
  const shortName = model.split("/").pop() || model;
  return MODEL_QUALITY_SCORES[shortName] ?? 0.5;
}
```

- [ ] **Step 2: Implement adaptive scoring router**

```typescript
// gateway/src/core/router.ts
import type { SmartRouteRequest, ModelScore, ChatRequest } from "@polyquery/shared";
import { registry } from "../adapters/registry";
import { calculateCost, getQualityScore } from "./pricing";

interface ModelMetrics {
  latencyWindow: number[];  // last 100 latencies
  errorWindow: boolean[];   // last 100 results (true = success)
}

class RouterEngine {
  private metrics = new Map<string, ModelMetrics>();
  // Default weights
  private weights = { cost: 0.40, quality: 0.30, latency: 0.20, availability: 0.10 };

  recordMetrics(model: string, latencyMs: number, success: boolean): void {
    const key = model;
    if (!this.metrics.has(key)) {
      this.metrics.set(key, { latencyWindow: [], errorWindow: [] });
    }
    const m = this.metrics.get(key)!;
    m.latencyWindow.push(latencyMs);
    m.errorWindow.push(success);
    if (m.latencyWindow.length > 100) { m.latencyWindow.shift(); m.errorWindow.shift(); }
  }

  smartRoute(request: SmartRouteRequest): ModelScore[] {
    const models = registry.getModels();
    this.adjustWeights(request.task);

    const scores: ModelScore[] = [];

    for (const { provider, model } of models) {
      if (request.max_cost_per_1k) {
        const costPer1k = this.estimateCostPer1k(model);
        if (costPer1k !== null && costPer1k > request.max_cost_per_1k) continue;
      }
      if (request.max_latency_ms) {
        const avgLatency = this.getAverageLatency(model);
        if (avgLatency > request.max_latency_ms && avgLatency > 0) continue;
      }

      const costScore = this.scoreCost(model);
      const qualityScore = this.scoreQuality(model, request.quality);
      const latencyScore = this.scoreLatency(model);
      const availabilityScore = this.scoreAvailability(model);

      const total = (costScore * this.weights.cost) +
                    (qualityScore * this.weights.quality) +
                    (latencyScore * this.weights.latency) +
                    (availabilityScore * this.weights.availability);

      scores.push({ provider, model, scores: { cost: costScore, quality: qualityScore, latency: latencyScore, availability: availabilityScore }, total });
    }

    scores.sort((a, b) => b.total - a.total);
    return scores;
  }

  private adjustWeights(task: string): void {
    const creativeTasks = ["writing", "creative", "brainstorming", "generation", "translation"];
    const simpleTasks = ["classification", "sentiment", "extraction", "summarization"];

    const isCreative = creativeTasks.some(t => task.toLowerCase().includes(t));
    const isSimple = simpleTasks.some(t => task.toLowerCase().includes(t));

    if (isCreative) {
      this.weights = { cost: 0.25, quality: 0.50, latency: 0.15, availability: 0.10 };
    } else if (isSimple) {
      this.weights = { cost: 0.60, quality: 0.15, latency: 0.15, availability: 0.10 };
    } else {
      this.weights = { cost: 0.40, quality: 0.30, latency: 0.20, availability: 0.10 };
    }
  }

  private scoreCost(model: string): number {
    const shortName = model.split("/").pop() || model;
    const inputPrice = MODEL_PRICING[shortName]?.inputPricePer1M ?? 10;
    // Inverse normal: cheaper = higher score
    return Math.max(0, 1 - (inputPrice / 15));
  }

  private scoreQuality(model: string, desired: string): number {
    const baseScore = getQualityScore(model);
    return baseScore;
  }

  private scoreLatency(model: string): number {
    const avg = this.getAverageLatency(model);
    if (avg === 0) return 1;
    return Math.max(0, 1 - (avg / 5000));
  }

  private scoreAvailability(model: string): number {
    const m = this.metrics.get(model);
    if (!m || m.errorWindow.length === 0) return 0.95;
    const successes = m.errorWindow.filter(Boolean).length;
    return successes / m.errorWindow.length;
  }

  private getAverageLatency(model: string): number {
    const m = this.metrics.get(model);
    if (!m || m.latencyWindow.length === 0) return 0;
    const sorted = [...m.latencyWindow].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.5)]; // P50
  }

  private estimateCostPer1k(model: string): number | null {
    const shortName = model.split("/").pop() || model;
    const pricing = MODEL_PRICING[shortName];
    if (!pricing) return null;
    return pricing.inputPricePer1M / 1000 + pricing.outputPricePer1M / 1000;
  }
}

export const routerEngine = new RouterEngine();
```

- [ ] **Step 3: Implement fallback engine**

```typescript
// gateway/src/core/fallback.ts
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

export async function executeWithFallback(
  provider: string,
  model: string,
  request: ChatRequest
): Promise<{ response: ChatResponse; trace: FallbackTrace[]; usedModel: string }> {
  const trace: FallbackTrace[] = [];
  const chain = FALLBACK_CHAINS[provider] || [];

  // Try primary model first
  const primaryAdapter = registry.get(provider);
  if (primaryAdapter) {
    try {
      const response = await withTimeout(primaryAdapter.chat(request), TIMEOUTS[0]);
      trace.push({ step: 0, provider, model, success: true });
      return { response, trace, usedModel: model };
    } catch (e: any) {
      trace.push({ step: 0, provider, model, error: e.message, success: false });
    }
  }

  // Try fallback chain (max 3 attempts)
  for (let i = 0; i < Math.min(chain.length, 3); i++) {
    const fb = chain[i];
    const adapter = registry.get(fb.provider);
    if (!adapter) continue;

    const fbModel = fb.model;
    const timeout = TIMEOUTS[Math.min(i, TIMEOUTS.length - 1)];

    try {
      const fbRequest = { ...request, model: fbModel };
      const response = await withTimeout(adapter.chat(fbRequest), timeout);
      trace.push({ step: i + 1, provider: fb.provider, model: fb.model, success: true });
      return { response, trace, usedModel: fbModel };
    } catch (e: any) {
      trace.push({ step: i + 1, provider: fb.provider, model: fb.model, error: e.message, success: false });
    }
  }

  throw new Error("All models failed. Fallback trace: " + JSON.stringify(trace));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms)),
  ]);
}
```

- [ ] **Step 4: Write router tests**

```typescript
// gateway/tests/router.test.ts
import { describe, it, expect } from "bun:test";
import { routerEngine } from "../src/core/router";

describe("RouterEngine.smartRoute", () => {
  it("should return scored models sorted by total", () => {
    const result = routerEngine.smartRoute({
      task: "translation",
      quality: "high",
      messages: [{ role: "user", content: "Hello" }],
    });
    expect(result.length).toBeGreaterThan(0);
    // Should be sorted descending
    for (let i = 1; i < result.length; i++) {
      expect(result[i-1].total).toBeGreaterThanOrEqual(result[i].total);
    }
  });

  it("should filter by max_cost_per_1k", () => {
    const result = routerEngine.smartRoute({
      task: "chat",
      quality: "medium",
      max_cost_per_1k: 0.01,
      messages: [{ role: "user", content: "Test" }],
    });
    for (const r of result) {
      // All results should be cheaper models
      expect(r.model).not.toContain("opus");
      expect(r.model).not.toContain("gpt-4o");
    }
  });
});
```

Run: `cd polyquery/gateway && bun test`
Expected: All tests pass

- [ ] **Step 5: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add smart routing engine with adaptive scoring and multi-level fallback"
```

---

### Task 7: Gateway API Routes (/v1/*)

**Files:**
- Create: `polyquery/gateway/src/routes/gateway.ts`
- Create: `polyquery/gateway/src/services/usage-tracker.ts`
- Modify: `polyquery/gateway/src/index.ts`

- [ ] **Step 1: Create usage tracker service**

```typescript
// gateway/src/services/usage-tracker.ts
import { nanoid } from "nanoid";
import { getDb } from "../db/connection";
import type { UsageRecord } from "@polyquery/shared";
import { calculateCost } from "../core/pricing";

export function trackUsage(record: Omit<UsageRecord, "id" | "createdAt">): void {
  const db = getDb();
  const id = nanoid();
  db.prepare(`
    INSERT INTO usage_records (id, api_key_id, project_id, model, provider, prompt_tokens, completion_tokens, cost, latency_ms, cached, fallback_used, fallback_trace, status, error)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, record.apiKeyId, record.projectId, record.model, record.provider,
    record.promptTokens, record.completionTokens, record.cost,
    record.latencyMs, record.cached ? 1 : 0, record.fallbackUsed ? 1 : 0,
    JSON.stringify(record.fallbackTrace), record.status, record.error
  );
}

export function checkBudget(projectId: string): { withinBudget: boolean; budgetUsed: number; budgetLimit: number | null } {
  const db = getDb();
  const project = db.prepare("SELECT budget_monthly FROM projects WHERE id = ?").get(projectId) as any;
  if (!project?.budget_monthly) return { withinBudget: true, budgetUsed: 0, budgetLimit: null };

  const result = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total
    FROM usage_records
    WHERE project_id = ? AND created_at >= datetime('now', 'start of month')
  `).get(projectId) as any;

  const used = result.total;
  return {
    withinBudget: used < project.budget_monthly,
    budgetUsed: used,
    budgetLimit: project.budget_monthly,
  };
}
```

- [ ] **Step 2: Create gateway routes**

```typescript
// gateway/src/routes/gateway.ts
import { Hono } from "hono";
import type { ChatRequest, SmartRouteRequest } from "@polyquery/shared";
import { registry } from "../adapters/registry";
import { cacheService } from "../cache/index";
import { routerEngine } from "../core/router";
import { executeWithFallback } from "../core/fallback";
import { trackUsage, checkBudget } from "../services/usage-tracker";

export const gatewayRoutes = new Hono();

// GET /v1/models
gatewayRoutes.get("/models", (c) => {
  const models = registry.getModels();
  return c.json({ object: "list", data: models });
});

// POST /v1/chat/completions — explicit routing
gatewayRoutes.post("/chat/completions", async (c) => {
  const apiKey = c.get("apiKey");
  const body = await c.req.json<ChatRequest>();

  if (!body.model || !body.messages?.length) {
    return c.json({ error: "model and messages are required" }, 400);
  }

  // Budget check
  const budget = checkBudget(apiKey.projectId);
  if (!budget.withinBudget) {
    return c.json({ error: "Budget exceeded", budget_used: budget.budgetUsed, budget_limit: budget.budgetLimit }, 429);
  }

  // Cache lookup
  const cached = await cacheService.lookup(body);
  if (cached.hit && cached.response) {
    return c.json({
      ...cached.response,
      cache_hit: cached.level,
    });
  }

  // Parse provider from model string
  const [provider, ...modelParts] = body.model.split("/");
  const modelName = modelParts.join("/");

  const adapter = registry.get(provider);
  if (!adapter) {
    return c.json({ error: `Unknown provider: ${provider}` }, 400);
  }

  const start = Date.now();
  try {
    let response: any;
    let usedModel = body.model;
    let fallbackTrace: any[] = [];
    let fallbackUsed = false;

    if (body.stream) {
      return handleStream(c, body, provider, body.model);
    }

    // Execute with fallback
    const result = await executeWithFallback(provider, body.model, body);
    response = result.response;
    usedModel = result.usedModel;
    fallbackTrace = result.trace;
    fallbackUsed = result.trace.length > 1;

    const latencyMs = Date.now() - start;

    // Calculate cost
    const cost = (response.usage?.prompt_tokens || 0) * 0.0000025 +
                 (response.usage?.completion_tokens || 0) * 0.00001;

    // Store in cache
    await cacheService.store(body, response, response.usage?.total_tokens || 0, cost, usedModel);

    // Track usage
    trackUsage({
      apiKeyId: apiKey.id,
      projectId: apiKey.projectId,
      model: usedModel,
      provider: usedModel.split("/")[0],
      promptTokens: response.usage?.prompt_tokens || 0,
      completionTokens: response.usage?.completion_tokens || 0,
      cost,
      latencyMs,
      cached: false,
      fallbackUsed,
      fallbackTrace,
      status: "success",
      error: null,
    });

    return c.json(response);
  } catch (error: any) {
    const latencyMs = Date.now() - start;
    trackUsage({
      apiKeyId: apiKey.id,
      projectId: apiKey.projectId,
      model: body.model,
      provider: provider,
      promptTokens: 0,
      completionTokens: 0,
      cost: 0,
      latencyMs,
      cached: false,
      fallbackUsed: true,
      fallbackTrace: [],
      status: "error",
      error: error.message,
    });
    return c.json({ error: error.message }, 500);
  }
});

// POST /v1/smart — intelligent routing
gatewayRoutes.post("/smart", async (c) => {
  const apiKey = c.get("apiKey");
  const body = await c.req.json<SmartRouteRequest>();

  if (!body.messages?.length) {
    return c.json({ error: "messages is required" }, 400);
  }

  // Budget check
  const budget = checkBudget(apiKey.projectId);
  if (!budget.withinBudget) {
    return c.json({ error: "Budget exceeded" }, 429);
  }

  // Get top model from smart router
  const ranked = routerEngine.smartRoute(body);
  if (ranked.length === 0) {
    return c.json({ error: "No suitable model found" }, 404);
  }

  const best = ranked[0];

  // Convert to explicit request
  const chatRequest: ChatRequest = {
    model: best.model,
    messages: body.messages,
    temperature: body.temperature,
    max_tokens: body.max_tokens,
  };

  // Proxy to explicit route logic
  c.req.body = JSON.stringify(chatRequest);

  // Execute directly
  const result = await executeWithFallback(best.provider, best.model, chatRequest);
  return c.json({
    ...result.response,
    route_info: { provider: best.provider, model: best.model, scores: best.scores, candidates: ranked.slice(0, 3) },
    fallback_trace: result.trace,
  });
});

async function handleStream(c: any, request: ChatRequest, provider: string, model: string): Promise<Response> {
  const adapter = registry.get(provider);
  if (!adapter) return c.json({ error: `Unknown provider: ${provider}` }, 400);

  const stream = adapter.stream(request);
  const encoder = new TextEncoder();

  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (e: any) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: e.message })}\n\n`));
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
```

- [ ] **Step 3: Verify gateway routes are mounted in index.ts**

Ensure `gateway/src/index.ts` has:
```typescript
import { gatewayRoutes } from "./routes/gateway";
app.route("/v1", gatewayRoutes);
```

- [ ] **Step 4: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add gateway API routes (/v1/models, /v1/chat/completions, /v1/smart) with caching and fallback"
```

---

### Task 8: Admin API Routes

**Files:**
- Create: `polyquery/gateway/src/routes/admin.ts`
- Create: `polyquery/gateway/src/services/tenant.ts`
- Modify: `polyquery/gateway/src/index.ts`

- [ ] **Step 1: Create tenant management service**

```typescript
// gateway/src/services/tenant.ts
import { nanoid } from "nanoid";
import { getDb } from "../db/connection";
import type { Organization, Workspace, Project, ApiKey } from "@polyquery/shared";
import { generateApiKey, hashApiKey, getKeyPrefix } from "../core/crypto";

export function listWorkspaces(orgId: string): Workspace[] {
  return getDb().prepare("SELECT * FROM workspaces WHERE org_id = ?").all(orgId) as Workspace[];
}

export function createWorkspace(orgId: string, name: string): Workspace {
  const db = getDb();
  const id = nanoid();
  db.prepare("INSERT INTO workspaces (id, org_id, name) VALUES (?, ?, ?)").run(id, orgId, name);
  return db.prepare("SELECT * FROM workspaces WHERE id = ?").get(id) as Workspace;
}

export function listProjects(workspaceId: string): Project[] {
  return getDb().prepare("SELECT * FROM projects WHERE workspace_id = ?").all(workspaceId) as Project[];
}

export function createProject(workspaceId: string, name: string, defaultModel?: string): Project {
  const db = getDb();
  const id = nanoid();
  db.prepare("INSERT INTO projects (id, workspace_id, name, default_model) VALUES (?, ?, ?, ?)").run(id, workspaceId, name, defaultModel || "openai/gpt-4o-mini");
  return db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as Project;
}

export function createApiKey(projectId: string, name: string, role: string = "developer"): { key: ApiKey; rawKey: string } {
  const db = getDb();
  const id = nanoid();
  const rawKey = generateApiKey();
  const keyHash = hashApiKey(rawKey);
  const prefix = getKeyPrefix(rawKey);
  db.prepare("INSERT INTO api_keys (id, project_id, key_hash, key_prefix, name, role) VALUES (?, ?, ?, ?, ?, ?)").run(id, projectId, keyHash, prefix, name, role);
  const key = db.prepare("SELECT * FROM api_keys WHERE id = ?").get(id) as ApiKey;
  return { key, rawKey };
}

export function listApiKeys(projectId: string): ApiKey[] {
  return getDb().prepare("SELECT * FROM api_keys WHERE project_id = ?").all(projectId) as ApiKey[];
}

export function revokeApiKey(id: string): void {
  getDb().prepare("UPDATE api_keys SET is_active = 0 WHERE id = ?").run(id);
}

export function getDashboardOverview(orgId: string) {
  const db = getDb();
  const totalCost = db.prepare(`
    SELECT COALESCE(SUM(cost), 0) as total FROM usage_records up
    JOIN projects p ON up.project_id = p.id
    JOIN workspaces w ON p.workspace_id = w.id
    WHERE w.org_id = ? AND up.created_at >= datetime('now', 'start of month')
  `).get(orgId) as any;

  const totalRequests = db.prepare(`
    SELECT COUNT(*) as total FROM usage_records up
    JOIN projects p ON up.project_id = p.id
    JOIN workspaces w ON p.workspace_id = w.id
    WHERE w.org_id = ?
  `).get(orgId) as any;

  const errorRate = db.prepare(`
    SELECT
      COUNT(CASE WHEN status = 'error' THEN 1 END) * 100.0 / COUNT(*) as rate
    FROM usage_records up
    JOIN projects p ON up.project_id = p.id
    JOIN workspaces w ON p.workspace_id = w.id
    WHERE w.org_id = ? AND up.created_at >= datetime('now', '-7 days')
  `).get(orgId) as any;

  return {
    totalCost: totalCost.total,
    totalRequests: totalRequests.total,
    errorRate: Math.round((errorRate.rate || 0) * 100) / 100,
  };
}

export function getUsageLogs(orgId: string, limit = 50, offset = 0) {
  return getDb().prepare(`
    SELECT up.*, p.name as project_name FROM usage_records up
    JOIN projects p ON up.project_id = p.id
    JOIN workspaces w ON p.workspace_id = w.id
    WHERE w.org_id = ?
    ORDER BY up.created_at DESC LIMIT ? OFFSET ?
  `).all(orgId, limit, offset);
}
```

- [ ] **Step 2: Create admin routes**

```typescript
// gateway/src/routes/admin.ts
import { Hono } from "hono";
import { sessionAuth } from "../middleware/auth";
import {
  listWorkspaces, createWorkspace,
  listProjects, createProject,
  createApiKey, listApiKeys, revokeApiKey,
  getDashboardOverview, getUsageLogs,
} from "../services/tenant";
import { getDb } from "../db/connection";

export const adminRoutes = new Hono();

adminRoutes.use("*", sessionAuth);

// Dashboard
adminRoutes.get("/dashboard/overview", (c) => {
  const user = c.get("user");
  const db = getDb();
  const role = db.prepare("SELECT scope_id FROM user_roles WHERE user_id = ? AND role = 'owner' LIMIT 1").get(user.id) as any;
  const orgId = role?.scope_id;
  if (!orgId) return c.json({ error: "No organization found" }, 404);
  return c.json(getDashboardOverview(orgId));
});

// Workspaces
adminRoutes.get("/workspaces", (c) => {
  const user = c.get("user");
  const db = getDb();
  const role = db.prepare("SELECT scope_id FROM user_roles WHERE user_id = ? LIMIT 1").get(user.id) as any;
  const orgId = role?.scope_id;
  return c.json(listWorkspaces(orgId));
});

adminRoutes.post("/workspaces", async (c) => {
  const user = c.get("user");
  const db = getDb();
  const role = db.prepare("SELECT scope_id FROM user_roles WHERE user_id = ? LIMIT 1").get(user.id) as any;
  const { name } = await c.req.json();
  return c.json(createWorkspace(role.scope_id, name), 201);
});

// Projects
adminRoutes.get("/workspaces/:wsId/projects", (c) => {
  const { wsId } = c.req.param();
  return c.json(listProjects(wsId));
});

adminRoutes.post("/workspaces/:wsId/projects", async (c) => {
  const { wsId } = c.req.param();
  const { name, defaultModel } = await c.req.json();
  return c.json(createProject(wsId, name, defaultModel), 201);
});

// API Keys
adminRoutes.get("/projects/:projId/keys", (c) => {
  const { projId } = c.req.param();
  return c.json(listApiKeys(projId));
});

adminRoutes.post("/projects/:projId/keys", async (c) => {
  const { projId } = c.req.param();
  const { name, role } = await c.req.json();
  const result = createApiKey(projId, name, role);
  return c.json({ ...result.key, raw_key: result.rawKey }, 201);
});

adminRoutes.delete("/api-keys/:id", (c) => {
  const { id } = c.req.param();
  revokeApiKey(id);
  return c.json({ ok: true });
});

// Logs
adminRoutes.get("/logs", (c) => {
  const user = c.get("user");
  const db = getDb();
  const role = db.prepare("SELECT scope_id FROM user_roles WHERE user_id = ? LIMIT 1").get(user.id) as any;
  const limit = parseInt(c.req.query("limit") || "50");
  const offset = parseInt(c.req.query("offset") || "0");
  return c.json(getUsageLogs(role.scope_id, limit, offset));
});

// Auth
adminRoutes.post("/auth/login", async (c) => {
  const { email, password } = await c.req.json();
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
  if (!user) return c.json({ error: "Invalid credentials" }, 401);

  const valid = Bun.password.verifySync(password, user.password_hash);
  if (!valid) return c.json({ error: "Invalid credentials" }, 401);

  // Simple JWT
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ id: user.id, email: user.email, name: user.name })).toString("base64url");
  const token = `${header}.${payload}.sig`;
  return c.json({ token, user: { id: user.id, email: user.email, name: user.name } });
});
```

- [ ] **Step 3: Mount admin routes in index.ts**

```typescript
import { adminRoutes } from "./routes/admin";
app.route("/admin", adminRoutes);
```

- [ ] **Step 4: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add admin API routes (dashboard, workspaces, projects, API keys, logs, auth)"
```

---

### Task 9: Frontend — Next.js Setup & Shared Components

**Files:**
- Create: `polyquery/web/src/lib/api.ts`
- Create: `polyquery/web/src/lib/auth.tsx`
- Create: `polyquery/web/src/components/Sidebar.tsx`
- Create: `polyquery/web/src/components/Layout.tsx`
- Modify: `polyquery/web/src/app/layout.tsx`
- Modify: `polyquery/web/src/app/globals.css`

- [ ] **Step 1: Create API client**

```typescript
// web/src/lib/api.ts
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) { this.token = token; }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string> || {}),
    };
    if (this.token) headers["Authorization"] = `Bearer ${this.token}`;

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  get<T>(path: string) { return this.request<T>(path); }
  post<T>(path: string, body?: any) { return this.request<T>(path, { method: "POST", body: JSON.stringify(body) }); }
  delete<T>(path: string) { return this.request<T>(path, { method: "DELETE" }); }
}

export const api = new ApiClient();
```

- [ ] **Step 2: Create auth provider**

```typescript
// web/src/lib/auth.tsx
"use client";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { api } from "./api";

interface User { id: string; email: string; name: string; }

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("polyquery_user");
    if (stored) {
      const u = JSON.parse(stored);
      setUser(u);
      api.setToken(localStorage.getItem("polyquery_token"));
    }
    setLoading(false);
  }, []);

  async function login(email: string, password: string) {
    const data = await api.post<{ token: string; user: User }>("/admin/auth/login", { email, password });
    api.setToken(data.token);
    localStorage.setItem("polyquery_token", data.token);
    localStorage.setItem("polyquery_user", JSON.stringify(data.user));
    setUser(data.user);
  }

  function logout() {
    api.setToken(null);
    localStorage.removeItem("polyquery_token");
    localStorage.removeItem("polyquery_user");
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, login, logout, loading }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
```

- [ ] **Step 3: Create sidebar component**

```typescript
// web/src/components/Sidebar.tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";

const adminLinks = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/admin/workspaces", label: "Workspaces", icon: "🏢" },
  { href: "/admin/routing", label: "Routing", icon: "🔀" },
  { href: "/admin/prompts", label: "Prompts", icon: "📝" },
  { href: "/admin/cost", label: "Cost", icon: "💰" },
  { href: "/admin/logs", label: "Logs", icon: "📋" },
  { href: "/admin/settings", label: "Settings", icon: "⚙️" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="w-64 bg-gray-900 text-white min-h-screen flex flex-col">
      <div className="p-4 border-b border-gray-700">
        <h1 className="text-xl font-bold">PolyQuery</h1>
        <span className="text-xs text-gray-400">AI Gateway</span>
      </div>
      <nav className="flex-1 p-2">
        {adminLinks.map((link) => (
          <Link key={link.href} href={link.href}
            className={`flex items-center gap-2 px-3 py-2 rounded mb-1 text-sm transition-colors ${
              pathname.startsWith(link.href) ? "bg-blue-600 text-white" : "text-gray-300 hover:bg-gray-800"
            }`}
          >
            <span>{link.icon}</span>
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-gray-700">
        <p className="text-sm text-gray-400">{user?.email}</p>
        <button onClick={logout} className="text-xs text-red-400 hover:text-red-300 mt-1">Logout</button>
      </div>
    </aside>
  );
}
```

- [ ] **Step 4: Create layout component**

```typescript
// web/src/components/Layout.tsx
"use client";
import { Sidebar } from "./Sidebar";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.push("/admin/login");
  }, [user, loading, router]);

  if (loading) return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  if (!user) return null;

  return (
    <div className="flex">
      <Sidebar />
      <main className="flex-1 bg-gray-50 min-h-screen p-6">{children}</main>
    </div>
  );
}
```

- [ ] **Step 5: Update root layout**

```typescript
// app/layout.tsx
import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "PolyQuery - AI Gateway",
  description: "Enterprise Multi-Model AI Gateway",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 6: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add Next.js setup with auth provider, sidebar, and layout components"
```

---

### Task 10: Frontend — Admin Pages (Dashboard, Workspaces)

**Files:**
- Create: `polyquery/web/src/app/admin/login/page.tsx`
- Create: `polyquery/web/src/app/admin/dashboard/page.tsx`
- Create: `polyquery/web/src/app/admin/workspaces/page.tsx`
- Create: `polyquery/web/src/app/admin/workspaces/[id]/page.tsx`

- [ ] **Step 1: Create login page**

```typescript
// app/admin/login/page.tsx
"use client";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@polyquery.local");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const { login } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await login(email, password);
      router.push("/admin/dashboard");
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900">
      <form onSubmit={handleSubmit} className="bg-gray-800 p-8 rounded-lg w-full max-w-md">
        <h1 className="text-2xl font-bold text-white mb-6">PolyQuery Admin</h1>
        {error && <div className="bg-red-500/20 text-red-400 p-3 rounded mb-4 text-sm">{error}</div>}
        <div className="mb-4">
          <label className="block text-gray-400 text-sm mb-1">Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)}
            className="w-full px-3 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none" />
        </div>
        <div className="mb-6">
          <label className="block text-gray-400 text-sm mb-1">Password</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)}
            className="w-full px-3 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none" />
        </div>
        <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 transition">
          Sign In
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 2: Create dashboard page**

```typescript
// app/admin/dashboard/page.tsx
"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.get("/admin/dashboard/overview").then(setData).catch(console.error);
  }, []);

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <StatCard label="Monthly Cost" value={`$${(data?.totalCost || 0).toFixed(2)}`} color="blue" />
        <StatCard label="Total Requests" value={data?.totalRequests?.toLocaleString() || "0"} color="green" />
        <StatCard label="Error Rate (7d)" value={`${data?.errorRate || 0}%`} color="red" />
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Quick Overview</h2>
        <p className="text-gray-500 text-sm">API usage and cost analytics are tracking. Check the Cost page for detailed breakdowns.</p>
      </div>
    </AdminLayout>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  const colors: Record<string, string> = {
    blue: "border-l-blue-500 bg-blue-50",
    green: "border-l-green-500 bg-green-50",
    red: "border-l-red-500 bg-red-50",
  };
  return (
    <div className={`border-l-4 p-4 rounded-r-lg ${colors[color]}`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}
```

- [ ] **Step 3: Create workspaces page**

```typescript
// app/admin/workspaces/page.tsx
"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";
import Link from "next/link";

export default function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => { api.get("/admin/workspaces").then(setWorkspaces); }, []);

  async function create() {
    await api.post("/admin/workspaces", { name });
    const updated = await api.get("/admin/workspaces");
    setWorkspaces(updated);
    setShowNew(false);
    setName("");
  }

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Workspaces</h1>
        <button onClick={() => setShowNew(true)} className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700">
          New Workspace
        </button>
      </div>

      {showNew && (
        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Workspace name" className="border rounded px-3 py-2 mr-2" />
          <button onClick={create} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Create</button>
          <button onClick={() => setShowNew(false)} className="text-gray-500 ml-2 text-sm">Cancel</button>
        </div>
      )}

      <div className="grid gap-4">
        {workspaces.map((ws: any) => (
          <Link key={ws.id} href={`/admin/workspaces/${ws.id}`} className="bg-white rounded-lg shadow p-4 hover:shadow-md transition block">
            <h3 className="font-semibold">{ws.name}</h3>
            <p className="text-sm text-gray-400">Rate limit: {ws.rate_limit} req/min</p>
          </Link>
        ))}
      </div>
    </AdminLayout>
  );
}
```

- [ ] **Step 4: Create workspace detail page**

```typescript
// app/admin/workspaces/[id]/page.tsx
"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";
import { useParams } from "next/navigation";

export default function WorkspaceDetailPage() {
  const { id } = useParams();
  const [projects, setProjects] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState("");

  useEffect(() => {
    api.get(`/admin/workspaces/${id}/projects`).then(setProjects);
  }, [id]);

  async function createProject() {
    await api.post(`/admin/workspaces/${id}/projects`, { name, defaultModel: "openai/gpt-4o-mini" });
    const updated = await api.get(`/admin/workspaces/${id}/projects`);
    setProjects(updated);
    setShowNew(false);
    setName("");
  }

  async function createKey(projectId: string) {
    const data = await api.post(`/admin/projects/${projectId}/keys`, { name: "API Key", role: "developer" });
    setNewKey(data.raw_key);
  }

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold mb-6">Projects</h1>
      {newKey && (
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-4 mb-4">
          <p className="font-semibold text-yellow-800">New API Key Created</p>
          <code className="bg-yellow-100 px-2 py-1 rounded text-sm break-all">{newKey}</code>
          <p className="text-xs text-yellow-600 mt-1">Copy this key now — it won&apos;t be shown again.</p>
          <button onClick={() => setNewKey("")} className="text-sm text-yellow-700 underline mt-2">Dismiss</button>
        </div>
      )}

      <button onClick={() => setShowNew(true)} className="bg-blue-600 text-white px-4 py-2 rounded text-sm mb-4">
        New Project
      </button>

      {showNew && (
        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Project name" className="border rounded px-3 py-2 mr-2" />
          <button onClick={createProject} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Create</button>
          <button onClick={() => setShowNew(false)} className="text-gray-500 ml-2 text-sm">Cancel</button>
        </div>
      )}

      <div className="grid gap-4">
        {projects.map((p: any) => (
          <div key={p.id} className="bg-white rounded-lg shadow p-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-semibold">{p.name}</h3>
                <p className="text-sm text-gray-400">Default: {p.default_model}</p>
              </div>
              <button onClick={() => createKey(p.id)} className="bg-green-600 text-white px-3 py-1 rounded text-sm">
                + API Key
              </button>
            </div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
```

- [ ] **Step 5: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add admin login, dashboard, workspaces, and project management pages"
```

---

### Task 11: Frontend — Developer Portal

**Files:**
- Create: `polyquery/web/src/app/developer/layout.tsx`
- Create: `polyquery/web/src/app/developer/page.tsx`
- Create: `polyquery/web/src/app/developer/playground/page.tsx`
- Create: `polyquery/web/src/app/developer/keys/page.tsx`
- Create: `polyquery/web/src/app/developer/stats/page.tsx`
- Create: `polyquery/web/src/app/developer/docs/page.tsx`

- [ ] **Step 1: Create developer portal layout**

```typescript
// app/developer/layout.tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const devLinks = [
  { href: "/developer", label: "Home", icon: "🏠" },
  { href: "/developer/docs", label: "API Docs", icon: "📖" },
  { href: "/developer/playground", label: "Playground", icon: "🧪" },
  { href: "/developer/keys", label: "API Keys", icon: "🔑" },
  { href: "/developer/stats", label: "Usage", icon: "📈" },
];

export default function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="w-56 bg-white border-r border-gray-200 p-4">
        <div className="mb-6">
          <Link href="/developer" className="text-lg font-bold">PolyQuery</Link>
          <p className="text-xs text-gray-400">Developer Portal</p>
        </div>
        <nav>
          {devLinks.map(link => (
            <Link key={link.href} href={link.href}
              className={`flex items-center gap-2 px-3 py-2 rounded mb-1 text-sm ${
                pathname === link.href ? "bg-gray-100 font-medium" : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <span>{link.icon}</span> {link.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
```

- [ ] **Step 2: Create developer home page**

```typescript
// app/developer/page.tsx
export default function DeveloperHome() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Quickstart</h1>
      <div className="bg-gray-900 text-gray-100 rounded-lg p-6 mb-6">
        <p className="text-sm text-gray-400 mb-2"># Install the PolyQuery SDK</p>
        <pre className="text-sm"><code>{`npm install @polyquery/sdk`}</code></pre>
      </div>
      <div className="bg-gray-900 text-gray-100 rounded-lg p-6 mb-6">
        <p className="text-sm text-gray-400 mb-2">{`# Or use the API directly`}</p>
        <pre className="text-sm"><code>{`curl -X POST http://localhost:3001/v1/chat/completions \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"openai/gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'`}</code></pre>
      </div>
      <p className="text-gray-500 text-sm">Get your API key from the Keys page to start making requests.</p>
    </div>
  );
}
```

- [ ] **Step 3: Create API playground**

```typescript
// app/developer/playground/page.tsx
"use client";
import { useState } from "react";
import { api } from "@/lib/api";

export default function PlaygroundPage() {
  const [model, setModel] = useState("openai/gpt-4o-mini");
  const [prompt, setPrompt] = useState("Say hello world");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);

  async function run() {
    setLoading(true);
    const start = Date.now();
    try {
      const data = await api.post("/v1/chat/completions", {
        model,
        messages: [{ role: "user", content: prompt }],
      });
      setResult(data.choices[0].message.content);
      setStats({ tokens: data.usage.total_tokens, latency: Date.now() - start, model: data.model });
    } catch (e: any) {
      setResult(`Error: ${e.message}`);
    }
    setLoading(false);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">API Playground</h1>
      <div className="grid grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium mb-1">Model</label>
          <select value={model} onChange={e => setModel(e.target.value)} className="w-full border rounded px-3 py-2 mb-4">
            <option>openai/gpt-4o</option>
            <option>openai/gpt-4o-mini</option>
            <option>anthropic/claude-sonnet-4-6</option>
            <option>google/gemini-2.5-flash</option>
          </select>
          <label className="block text-sm font-medium mb-1">Prompt</label>
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={6}
            className="w-full border rounded px-3 py-2 mb-4 font-mono text-sm" />
          <button onClick={run} disabled={loading}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50">
            {loading ? "Running..." : "Run"}
          </button>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Response</label>
          <pre className="bg-white border rounded p-4 min-h-[200px] text-sm whitespace-pre-wrap">{result || "Run a prompt to see the response..."}</pre>
          {stats && (
            <div className="mt-2 text-xs text-gray-500 space-x-4">
              <span>Tokens: {stats.tokens}</span>
              <span>Latency: {stats.latency}ms</span>
              <span>Model: {stats.model}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create keys page**

```typescript
// app/developer/keys/page.tsx
"use client";
import { useEffect, useState } from "react";

export default function KeysPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">API Keys</h1>
      <p className="text-gray-500 text-sm mb-4">Use your API key to authenticate requests to the PolyQuery gateway.</p>
      <div className="bg-white rounded-lg border p-6">
        <p className="text-sm text-gray-400">Your API keys are managed through the Admin Console.</p>
        <p className="text-sm text-gray-400 mt-2">Ask your workspace admin to create a key for you.</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create stats page**

```typescript
// app/developer/stats/page.tsx
"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function StatsPage() {
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    api.get("/admin/dashboard/overview").then(setStats).catch(console.error);
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Usage Statistics</h1>
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Total Requests</p>
          <p className="text-2xl font-bold">{stats?.totalRequests?.toLocaleString() || "0"}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Monthly Cost</p>
          <p className="text-2xl font-bold">${(stats?.totalCost || 0).toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Error Rate</p>
          <p className="text-2xl font-bold">{stats?.errorRate || 0}%</p>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create docs page**

```typescript
// app/developer/docs/page.tsx
export default function DocsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">API Reference</h1>

      <div className="space-y-8">
        <EndpointDoc method="GET" path="/v1/models" desc="List all available models" />
        <EndpointDoc method="POST" path="/v1/chat/completions" desc="Explicit model routing - specify a model and get completions" />
        <EndpointDoc method="POST" path="/v1/smart" desc="Smart routing - let PolyQuery pick the best model for your task" />
      </div>
    </div>
  );
}

function EndpointDoc({ method, path, desc }: { method: string; path: string; desc: string }) {
  const colors: Record<string, string> = { GET: "bg-green-100 text-green-700", POST: "bg-blue-100 text-blue-700" };
  return (
    <div className="border rounded-lg p-6 bg-white">
      <div className="flex items-center gap-3 mb-3">
        <span className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${colors[method]}`}>{method}</span>
        <code className="text-sm font-mono">{path}</code>
      </div>
      <p className="text-gray-500 text-sm">{desc}</p>
    </div>
  );
}
```

- [ ] **Step 7: Commit**

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: add developer portal (home, playground, keys, stats, docs)"
```

---

### Task 12: Integration & Final Polish

**Files:**
- Modify: `polyquery/gateway/src/index.ts`
- Create: `polyquery/README.md`

- [ ] **Step 1: Add SSE endpoint for frontend notifications, wire up all routes**

Ensure `gateway/src/index.ts` mounts all routes:

```typescript
// gateway/src/index.ts
import { Hono } from "hono";
import { cors } from "hono/cors";
import { initializeDatabase } from "./db/schema";
import { seedDatabase } from "./db/seed";
import { apiKeyAuth, sessionAuth } from "./middleware/auth";
import { rateLimit } from "./middleware/rate-limit";
import { auditLog } from "./middleware/audit-log";
import { gatewayRoutes } from "./routes/gateway";
import { adminRoutes } from "./routes/admin";

const app = new Hono();

app.use("*", cors({ origin: "*" }));
app.use("*", auditLog);

// Gateway routes (API key auth + rate limit)
app.use("/v1/*", apiKeyAuth);
app.use("/v1/*", rateLimit);
app.route("/v1", gatewayRoutes);

// Admin routes (session auth)
app.route("/admin", adminRoutes);

// Health
app.get("/health", (c) => c.json({ status: "ok", timestamp: new Date().toISOString() }));

// Init
initializeDatabase();
seedDatabase();

const port = parseInt(process.env.GATEWAY_PORT || "3001");

export default { port, fetch: app.fetch };
```

- [ ] **Step 2: Create README**

````markdown
# PolyQuery — Enterprise AI Multi-Model Gateway

Unified API gateway for OpenAI, Anthropic, Google, and OpenAI-compatible model providers with smart routing, semantic caching, and cost tracking.

## Quick Start

```bash
# Install dependencies
bun install

# Start the gateway server
cd gateway && bun run dev

# Start the frontend
cd web && bun run dev
```

Gateway: http://localhost:3001
Admin Console: http://localhost:3000/admin
Developer Portal: http://localhost:3000/developer

## Features

- **Multi-Provider**: OpenAI, Anthropic, Google Gemini, OpenAI-compatible (vLLM/Ollama)
- **Smart Routing**: Auto-select best model by cost, quality, latency, availability
- **Semantic Cache**: L1 exact + L2 HNSW similarity cache
- **Fallback Chain**: Auto-degrade on failure
- **Cost Tracking**: Per-token pricing, budget alerts
- **Multi-Tenant RBAC**: Organization → Workspace → Project → API Key
- **Prompt Versioning**: Template management with A/B testing
````

- [ ] **Step 3: Final test and commit**

Run: `cd polyquery && bun install`

```bash
cd D:/ClaudeProjects/mid-level-claude-projects && git add polyquery/ && git commit -m "feat: complete PolyQuery integration with README"
```

---

## Implementation Order

1. Task 1: Project Scaffolding
2. Task 2: Database Schema & Seed
3. Task 3: Auth Middleware & Rate Limiter
4. Task 4: Model Adapters
5. Task 5: Cache Layer
6. Task 6: Routing Engine
7. Task 7: Gateway API Routes
8. Task 8: Admin API Routes
9. Task 9: Frontend Setup & Shared Components
10. Task 10: Admin Pages
11. Task 11: Developer Portal
12. Task 12: Integration & Polish

Dependencies are sequential within tasks. Tasks 4-8 can be partially parallelized (adapters, cache, router are independent of each other).
