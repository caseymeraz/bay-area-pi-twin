import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SEED_PERSONAS } from '../data/seedPersonas.js';

let dbInstance: DatabaseSync | null = null;

export function initDatabase(dbPath?: string): DatabaseSync {
  if (dbInstance && !dbPath) {
    return dbInstance;
  }

  const resolvedPath =
    dbPath ?? path.resolve(process.cwd(), 'data', 'baytwin.sqlite');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS personas (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      hiring_segment TEXT NOT NULL,
      accident_stage TEXT NOT NULL,
      primary_language TEXT NOT NULL,
      is_flagship INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_personas_city ON personas(city);
    CREATE INDEX IF NOT EXISTS idx_personas_segment ON personas(hiring_segment);
    CREATE INDEX IF NOT EXISTS idx_personas_lang ON personas(primary_language);

    CREATE TABLE IF NOT EXISTS focus_group_runs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      asset_type TEXT NOT NULL,
      mode TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roleplay_sessions (
      id TEXT PRIMARY KEY,
      persona_id TEXT NOT NULL,
      persona_name TEXT NOT NULL,
      persona_city TEXT NOT NULL,
      persona_language TEXT NOT NULL,
      mode TEXT NOT NULL,
      language_mode TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      current_trust_score INTEGER NOT NULL,
      initial_trust_score INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      scorecard_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roleplay_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      english_translation TEXT,
      trust_score_after INTEGER,
      trust_delta INTEGER,
      internal_thought TEXT,
      addressed_concerns_json TEXT,
      missed_opportunities_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES roleplay_sessions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_roleplay_messages_session ON roleplay_messages(session_id);

    CREATE TABLE IF NOT EXISTS survey_runs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) as count FROM personas').get() as { count: number };
  if (countRow.count === 0) {
    const insertStmt = db.prepare(`
      INSERT INTO personas (
        id, name, city, hiring_segment, accident_stage, primary_language, is_flagship, payload, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of SEED_PERSONAS) {
      insertStmt.run(
        p.id,
        p.name,
        p.city,
        p.psychometrics.hiringSegment,
        p.crashContext.accidentStage,
        p.primaryLanguage,
        p.isFlagship ? 1 : 0,
        JSON.stringify(p),
        p.createdAt
      );
    }
  }

  if (!dbPath) {
    dbInstance = db;
  }
  return db;
}

export function getDb(): DatabaseSync {
  return dbInstance ?? initDatabase();
}

export function setDbForTesting(db: DatabaseSync | null): void {
  dbInstance = db;
}
