import { randomUUID } from "crypto";
import { getDb } from "../db/connection";
import type { FallbackTrace } from "@polyquery/shared";

export function trackUsage(params: {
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
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO usage_records (id, api_key_id, project_id, model, provider, prompt_tokens, completion_tokens, cost, latency_ms, cached, fallback_used, fallback_trace, status, error)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    randomUUID(),
    params.apiKeyId,
    params.projectId,
    params.model,
    params.provider,
    params.promptTokens,
    params.completionTokens,
    params.cost,
    params.latencyMs,
    params.cached ? 1 : 0,
    params.fallbackUsed ? 1 : 0,
    JSON.stringify(params.fallbackTrace),
    params.status,
    params.error
  );
}

export function checkBudget(projectId: string): {
  withinBudget: boolean;
  used: number;
  limit: number | null;
} {
  const db = getDb();
  const proj = db
    .prepare("SELECT budget_monthly FROM projects WHERE id = ?")
    .get(projectId) as { budget_monthly: number | null } | undefined;

  if (!proj?.budget_monthly) {
    return { withinBudget: true, used: 0, limit: null };
  }

  const result = db
    .prepare(
      `SELECT COALESCE(SUM(cost), 0) as total
       FROM usage_records
       WHERE project_id = ?
         AND created_at >= datetime('now', 'start of month')`
    )
    .get(projectId) as { total: number };

  return {
    withinBudget: result.total < proj.budget_monthly,
    used: result.total,
    limit: proj.budget_monthly,
  };
}
