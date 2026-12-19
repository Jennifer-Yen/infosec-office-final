import { resolve } from 'node:path';
import { Pool } from 'pg';
import { PGlite } from '@electric-sql/pglite';

export interface Queryable {
  query<T extends Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface Database extends Queryable {
  transaction<T>(run: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const schema = `
  CREATE TABLE IF NOT EXISTS players (
    id uuid PRIMARY KEY,
    token_hash text UNIQUE NOT NULL,
    nickname text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS training_sessions (
    id uuid PRIMARY KEY,
    player_id uuid NOT NULL REFERENCES players(id),
    nickname text NOT NULL,
    score integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz
  );
  CREATE INDEX IF NOT EXISTS training_player_idx ON training_sessions (player_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS scene_sessions (
    id uuid PRIMARY KEY,
    session_id uuid NOT NULL REFERENCES training_sessions(id),
    scene_id text NOT NULL,
    elapsed_ms integer NOT NULL DEFAULT 0 CHECK (elapsed_ms >= 0),
    started_at timestamptz,
    visited_at timestamptz,
    finished_at timestamptz,
    UNIQUE (session_id, scene_id),
    UNIQUE (id, session_id)
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_active_scene_idx
    ON scene_sessions (session_id) WHERE started_at IS NOT NULL;
  CREATE TABLE IF NOT EXISTS question_versions (
    id text PRIMARY KEY,
    question_id text NOT NULL,
    scene_id text NOT NULL,
    review_status text NOT NULL CHECK (review_status = 'approved'),
    content jsonb NOT NULL
  );
  CREATE TABLE IF NOT EXISTS training_questions (
    session_id uuid NOT NULL REFERENCES training_sessions(id),
    version_id text NOT NULL REFERENCES question_versions(id),
    position integer NOT NULL,
    PRIMARY KEY (session_id, version_id),
    UNIQUE (session_id, position)
  );
  CREATE TABLE IF NOT EXISTS hint_events (
    request_id uuid PRIMARY KEY,
    session_id uuid NOT NULL,
    scene_session_id uuid NOT NULL,
    version_id text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (session_id, version_id) REFERENCES training_questions(session_id, version_id),
    FOREIGN KEY (scene_session_id, session_id) REFERENCES scene_sessions(id, session_id)
  );
  CREATE TABLE IF NOT EXISTS answer_events (
    id uuid PRIMARY KEY,
    request_id uuid UNIQUE NOT NULL,
    session_id uuid NOT NULL,
    scene_session_id uuid NOT NULL,
    version_id text NOT NULL,
    choice_id text NOT NULL,
    choice_text text NOT NULL,
    correct boolean NOT NULL,
    hinted boolean NOT NULL,
    attempt integer NOT NULL CHECK (attempt > 0),
    elapsed_seconds integer NOT NULL CHECK (elapsed_seconds >= 0),
    delta integer NOT NULL,
    score integer NOT NULL,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (session_id, version_id) REFERENCES training_questions(session_id, version_id),
    FOREIGN KEY (scene_session_id, session_id) REFERENCES scene_sessions(id, session_id),
    UNIQUE (session_id, version_id, attempt)
  );
  ALTER TABLE training_sessions DROP CONSTRAINT IF EXISTS training_sessions_score_check;
  ALTER TABLE hint_events ADD COLUMN IF NOT EXISTS charged boolean NOT NULL DEFAULT false;
  ALTER TABLE hint_events ADD COLUMN IF NOT EXISTS delta integer NOT NULL DEFAULT 0;
  ALTER TABLE hint_events ADD COLUMN IF NOT EXISTS score integer;
  ALTER TABLE scene_sessions ADD COLUMN IF NOT EXISTS timer_token uuid;
  CREATE UNIQUE INDEX IF NOT EXISTS one_correct_answer_idx
    ON answer_events (session_id, version_id) WHERE correct;
  CREATE TABLE IF NOT EXISTS learning_materials (
    id text PRIMARY KEY,
    kind text NOT NULL CHECK (kind IN ('card', 'case')),
    review_status text NOT NULL CHECK (review_status IN ('draft', 'approved', 'retired')),
    content jsonb NOT NULL
  );
  CREATE TABLE IF NOT EXISTS learning_reports (
    id uuid PRIMARY KEY,
    session_id uuid UNIQUE NOT NULL REFERENCES training_sessions(id),
    stats jsonb NOT NULL,
    feedback jsonb NOT NULL,
    case_ids text[] NOT NULL,
    cases jsonb NOT NULL,
    generated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS ai_usage (
    player_id uuid NOT NULL REFERENCES players(id),
    window_start timestamptz NOT NULL,
    requests integer NOT NULL,
    PRIMARY KEY (player_id, window_start)
  );
  CREATE TABLE IF NOT EXISTS ai_global_usage (
    usage_day date PRIMARY KEY,
    requests integer NOT NULL
  );
`;

export async function openDatabase(dataDir = process.env.LOCAL_DATABASE_DIR || resolve('.infosec-db')): Promise<Database> {
  if (process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 5000 });
    pool.on('error', () => console.error('PostgreSQL idle connection error'));
    const db: Database = {
      query: (sql, params) => pool.query(sql, params),
      async transaction(run) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await run({ query: (sql, params) => client.query(sql, params) });
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK').catch(() => {});
          throw error;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
    try {
      await db.transaction(async (tx) => {
        await tx.query('SELECT pg_advisory_xact_lock(384963105)');
        await tx.query(schema);
      });
      return db;
    } catch (error) {
      await db.close();
      throw error;
    }
  }

  if (process.env.VERCEL) throw new Error('DATABASE_URL is required on Vercel');
  return openLocalDatabase(dataDir);
}

export async function openLocalDatabase(dataDir: string): Promise<Database> {
  const pg = await PGlite.create(dataDir);
  await pg.exec(schema);
  return {
    query: (sql, params) => pg.query(sql, params),
    transaction: (run) => pg.transaction((tx) => run(tx)),
    close: () => pg.close(),
  };
}
