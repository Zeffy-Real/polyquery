import { Database } from "bun:sqlite";
import { join } from "path";
import { mkdirSync } from "fs";

const DB_PATH = process.env.DATABASE_PATH || "./data/polyquery.db";

let db: Database | null = null;

export function getDb(): Database {
  if (!db) {
    mkdirSync(join(DB_PATH, ".."), { recursive: true });
    db = new Database(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL");
    db.exec("PRAGMA foreign_keys = ON");
  }
  return db;
}
