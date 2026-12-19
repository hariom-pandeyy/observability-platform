"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initAiTables = initAiTables;
const db_1 = require("./db");
/**
 * Ensure GenAI/AIOps supporting tables exist in PostgreSQL without altering
 * existing core monitoring tables.
 */
async function initAiTables() {
    await db_1.pool.query(`
    CREATE TABLE IF NOT EXISTS ai_runbooks (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      file_name TEXT,
      file_type TEXT,
      monitor_url TEXT,
      page_count INTEGER DEFAULT 1,
      chunks_count INTEGER DEFAULT 0,
      content_text TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
    await db_1.pool.query(`
    ALTER TABLE ai_runbooks ADD COLUMN IF NOT EXISTS content_text TEXT;
  `);
    await db_1.pool.query(`
    CREATE TABLE IF NOT EXISTS incident_analyses (
      id SERIAL PRIMARY KEY,
      incident_id INTEGER UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      severity TEXT NOT NULL,
      summary TEXT NOT NULL,
      probable_causes JSONB NOT NULL DEFAULT '[]'::jsonb,
      recommended_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
      citations JSONB NOT NULL DEFAULT '[]'::jsonb,
      resolution_note TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);
    await db_1.pool.query(`
    CREATE TABLE IF NOT EXISTS ai_chat_messages (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      citations JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
    await db_1.pool.query(`
    CREATE INDEX IF NOT EXISTS idx_ai_runbooks_user ON ai_runbooks (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_ai_chat_user ON ai_chat_messages (user_id, created_at ASC);
  `);
    await db_1.pool.query(`
    ALTER TABLE monitor_logs ADD COLUMN IF NOT EXISTS status_code INTEGER;
    ALTER TABLE monitor_logs ADD COLUMN IF NOT EXISTS error_message TEXT;
  `);
}
//# sourceMappingURL=initAiTables.js.map