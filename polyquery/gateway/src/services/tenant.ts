import { nanoid } from "nanoid";
import { getDb } from "../db/connection";
import type { Workspace, Project, ApiKey } from "@polyquery/shared";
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
