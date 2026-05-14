import { randomUUID } from "crypto";
import { password } from "bun";
import { getDb } from "./connection";
import { generateApiKey, hashApiKey } from "../core/crypto";

export function seedDatabase(): void {
  const db = getDb();

  const orgExists = db.prepare("SELECT id FROM organizations LIMIT 1").get();
  if (orgExists) return;

  const generateId = () => randomUUID();

  const orgId = generateId();
  const wsId = generateId();
  const projId = generateId();
  const adminId = generateId();
  const apikeyId = generateId();

  // Org
  db.prepare("INSERT INTO organizations (id, name, slug, plan) VALUES (?, ?, ?, ?)").run(orgId, "Default Org", "default", "pro");

  // Workspace
  db.prepare("INSERT INTO workspaces (id, org_id, name) VALUES (?, ?, ?)").run(wsId, orgId, "Default Workspace");

  // Project
  db.prepare("INSERT INTO projects (id, workspace_id, name, default_model) VALUES (?, ?, ?, ?)").run(projId, wsId, "Default Project", "openai/gpt-4o-mini");

  // Admin user (password: admin123)
  db.prepare("INSERT INTO users (id, email, password_hash, name) VALUES (?, ?, ?, ?)").run(adminId, "admin@polyquery.local", password.hashSync("admin123"), "Admin");

  // Admin role
  db.prepare("INSERT INTO user_roles (user_id, scope_type, scope_id, role) VALUES (?, ?, ?, ?)").run(adminId, "org", orgId, "owner");

  // Default API Key
  const rawKey = generateApiKey();
  const keyHash = hashApiKey(rawKey);
  db.prepare("INSERT INTO api_keys (id, project_id, key_hash, key_prefix, name, role) VALUES (?, ?, ?, ?, ?, ?)").run(apikeyId, projId, keyHash, "poly_sk_", "Default Key", "developer");

  console.log("Seed complete.");
  console.log(`Admin: admin@polyquery.local / admin123`);
  console.log(`Default API Key: ${rawKey}`);
  console.log("Save this key - it won't be shown again!");
}
