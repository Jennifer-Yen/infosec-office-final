import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SCENES } from '../src/data/gameData.js';
import type { AnswerEvent, Training } from '../src/types/game.js';
import type { Database, Queryable } from './db.js';
import { publicQuestion, type Question } from './questionBank.js';
import { anchorScene, sceneElapsedMs, sceneExpired } from './sceneClock.js';

export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
type Session = { id: string; nickname: string; score: number; finished_at: Date | null };
type SceneRecord = { id: string; scene_id: string; elapsed_ms: number; started_at: Date | null; finished_at: Date | null; timer_token: string | null };
type EventRow = {
  id: string; version_id: string; choice_id: string; choice_text: string;
  correct: boolean; hinted: boolean; attempt: number; elapsed_seconds: number;
  delta: number; score: number; submitted_at: Date;
};
type Hint = { version_id: string; scene_session_id: string; charged: boolean; delta: number };

export async function playerId(db: Queryable, token?: string) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const { rows } = await db.query<{ id: string }>('SELECT id FROM players WHERE token_hash = $1', [hashToken(token)]);
  return rows[0]?.id ?? null;
}

export async function createPlayer(db: Queryable) {
  const token = randomBytes(32).toString('base64url');
  await db.query('INSERT INTO players (id, token_hash, nickname) VALUES ($1, $2, $3)', [randomUUID(), hashToken(token), '']);
  return token;
}

async function ownedSession(db: Queryable, owner: string, id: string, lock = false) {
  const { rows } = await db.query<Session>(`SELECT id, nickname, score, finished_at FROM training_sessions
    WHERE id = $1 AND player_id = $2 ${lock ? 'FOR UPDATE' : ''}`, [id, owner]);
  if (!rows[0]) throw new AppError(404, '找不到這筆訓練。請使用建立訓練時的瀏覽器。');
  return rows[0];
}

async function questionsFor(db: Queryable, id: string) {
  const { rows } = await db.query<{ content: Question }>(`SELECT q.content FROM training_questions tq
    JOIN question_versions q ON q.id = tq.version_id WHERE tq.session_id = $1 ORDER BY tq.position`, [id]);
  return rows.map((row) => row.content);
}

async function scenesFor(db: Queryable, id: string) {
  const scenes = (await db.query<SceneRecord>('SELECT * FROM scene_sessions WHERE session_id = $1', [id])).rows;
  const now = Date.now();
  for (const scene of scenes) {
    if (sceneExpired(scene, now)) {
      const elapsed = sceneElapsedMs(scene, now);
      await stopScene(db, scene, now, false);
      scene.elapsed_ms = elapsed;
      scene.started_at = null;
      scene.timer_token = null;
      anchorScene(scene);
    }
  }
  return scenes;
}

export async function pauseSessionScenes(tx: Queryable, id: string) {
  for (const scene of await scenesFor(tx, id)) {
    if (scene.started_at) await stopScene(tx, scene, Date.now(), false);
  }
}

async function eventsFor(db: Queryable, id: string) {
  return (await db.query<EventRow>(`SELECT * FROM answer_events WHERE session_id = $1
    ORDER BY submitted_at, version_id, attempt`, [id])).rows;
}

async function hintsFor(db: Queryable, id: string) {
  return (await db.query<Hint>('SELECT version_id, scene_session_id, charged, delta FROM hint_events WHERE session_id = $1', [id])).rows;
}

const elapsedMs = sceneElapsedMs;

function eventView(event: EventRow, question: Question): AnswerEvent {
  return {
    id: event.id, questionId: question.id, versionId: event.version_id, sceneId: question.sceneId, title: question.title,
    choice: event.choice_text, correct: event.correct, hinted: event.hinted, attempt: event.attempt,
    elapsedSeconds: event.elapsed_seconds, submittedAt: new Date(event.submitted_at).toISOString(),
    score: event.score, delta: event.delta, tip: question.knowledgeTip,
    explanation: event.correct ? question.correctExplanation : question.incorrectExplanation,
  };
}

async function sessionData(db: Queryable, session: Session) {
  const questions = await questionsFor(db, session.id);
  const events = (await eventsFor(db, session.id)).map((event) =>
    eventView(event, questions.find((q) => q.versionId === event.version_id)!));
  const hints = await hintsFor(db, session.id);
  return { questions, events, hints };
}

async function snapshot(db: Queryable, session: Session): Promise<Training> {
  const { questions, events, hints } = await sessionData(db, session);
  const scenes = await scenesFor(db, session.id);
  const versionsHinted = new Set(hints.map((hint) => hint.version_id));
  const now = Date.now();
  return {
    id: session.id, nickname: session.nickname, score: session.score, finished: !!session.finished_at,
    questions: questions.map((q) => publicQuestion(q, session.id)),
    events,
    completedRiskIds: events.filter((event) => event.correct).map((event) => event.questionId),
    hintedRiskIds: questions.filter((q) => versionsHinted.has(q.versionId)).map((q) => q.id),
    sceneTimes: Object.fromEntries(scenes.map((scene) => [scene.scene_id, Math.floor(elapsedMs(scene, now) / 1000)])),
    activeSceneId: scenes.find((scene) => scene.started_at)?.scene_id ?? null,
    activeTimerToken: scenes.find((scene) => scene.started_at)?.timer_token ?? null,
  };
}

export async function readTraining(db: Database, owner: string, id: string) {
  return db.transaction(async (tx) => snapshot(tx, await ownedSession(tx, owner, id, true)));
}

export async function startTraining(db: Database, owner: string, id: string, nickname: string, versionIds: string[]) {
  return db.transaction(async (tx) => {
    await tx.query('SELECT id FROM players WHERE id = $1 FOR UPDATE', [owner]);
    const inserted = await tx.query(`INSERT INTO training_sessions (id, player_id, nickname) VALUES ($1, $2, $3)
      ON CONFLICT (id) DO NOTHING RETURNING id`, [id, owner, nickname]);
    const session = await ownedSession(tx, owner, id, true);
    if (inserted.rows.length) {
      await tx.query('UPDATE players SET nickname = $2 WHERE id = $1', [owner, nickname]);
      for (const scene of await tx.query<SceneRecord>(`SELECT * FROM scene_sessions
        WHERE started_at IS NOT NULL AND session_id IN (SELECT id FROM training_sessions WHERE player_id = $1 AND id <> $2)
        FOR UPDATE`, [owner, id]).then((r) => r.rows)) {
        await stopScene(tx, scene, Date.now(), false);
      }
      for (const [i, versionId] of versionIds.entries()) {
        await tx.query('INSERT INTO training_questions (session_id, version_id, position) VALUES ($1, $2, $3)',
          [id, versionId, i]);
      }
      for (const scene of SCENES) {
        await tx.query('INSERT INTO scene_sessions (id, session_id, scene_id) VALUES ($1, $2, $3)',
          [randomUUID(), id, scene.id]);
      }
    }
    return snapshot(tx, session);
  });
}

async function stopScene(tx: Queryable, scene: SceneRecord, now: number, complete: boolean) {
  await tx.query(`UPDATE scene_sessions SET elapsed_ms = $2, started_at = NULL, timer_token = NULL,
    finished_at = CASE WHEN $3::boolean THEN $4::timestamptz ELSE finished_at END WHERE id = $1`,
  [scene.id, elapsedMs(scene, now), complete, new Date(now).toISOString()]);
  anchorScene({ ...scene, started_at: null });
}

export async function changeTimer(db: Database, owner: string, id: string, sceneId: string, start: boolean,
  options: { token?: string; heartbeat?: boolean } = {}) {
  return db.transaction(async (tx) => {
    const session = await ownedSession(tx, owner, id, true);
    const scenes = await scenesFor(tx, id);
    const scene = scenes.find((s) => s.scene_id === sceneId);
    if (!scene) throw new AppError(400, '找不到指定的場景。');
    // A delayed unload request must never pause or extend a newer timer run.
    if (options.token && scene.timer_token !== options.token) return snapshot(tx, session);
    const now = Date.now();
    const monotonic = performance.now();
    const active = scenes.find((s) => s.started_at);
    if (options.heartbeat && scene.started_at) {
      const elapsed = elapsedMs(scene, now);
      await tx.query('UPDATE scene_sessions SET elapsed_ms = $2, started_at = $3 WHERE id = $1',
        [scene.id, elapsed, new Date(now).toISOString()]);
      anchorScene({ ...scene, elapsed_ms: elapsed, started_at: new Date(now) }, monotonic);
    } else if (start && !options.heartbeat && !scene.finished_at && !scene.started_at) {
      if (active) await stopScene(tx, active, now, false);
      await tx.query(`UPDATE scene_sessions SET started_at = $2, visited_at = COALESCE(visited_at, $2), timer_token = $3
        WHERE id = $1`, [scene.id, new Date(now).toISOString(), randomUUID()]);
      anchorScene({ ...scene, started_at: new Date(now) }, monotonic);
    }
    if (!start && !options.heartbeat && scene.started_at) await stopScene(tx, scene, now, false);
    return snapshot(tx, session);
  });
}

function runningScene(scenes: SceneRecord[], sceneId: string) {
  const scene = scenes.find((s) => s.scene_id === sceneId && s.started_at && !s.finished_at);
  if (!scene) throw new AppError(409, '請先從任務說明開始或繼續排查。');
  return scene;
}

export async function requestHint(db: Database, owner: string, id: string, sceneId: string, requestId: string) {
  return db.transaction(async (tx) => {
    const session = await ownedSession(tx, owner, id, true);
    const { rows: [previous] } = await tx.query<Hint>(
      'SELECT version_id, scene_session_id FROM hint_events WHERE session_id = $1 AND request_id = $2', [id, requestId]);
    const questions = await questionsFor(tx, id);
    if (previous) {
      const question = questions.find((q) => q.versionId === previous.version_id)!;
      if (question.sceneId !== sceneId) throw new AppError(409, '請重新取得提示。');
      return { riskId: question.id, training: await snapshot(tx, session) };
    }
    const scene = runningScene(await scenesFor(tx, id), sceneId);
    const events = await eventsFor(tx, id);
    const hints = await hintsFor(tx, id);
    const remaining = questions.filter((q) => q.sceneId === sceneId &&
      !events.some((e) => e.version_id === q.versionId && e.correct));
    const unhinted = remaining.filter((q) => !hints.some((h) => h.version_id === q.versionId));
    const pool = unhinted.length ? unhinted : remaining;
    if (!pool.length) throw new AppError(409, '本關已完成。');
    const question = pool[Math.floor(Math.random() * pool.length)];
    const score = session.score - 50;
    const inserted = await tx.query(`INSERT INTO hint_events (request_id, session_id, scene_session_id, version_id, charged, delta, score)
      VALUES ($1, $2, $3, $4, true, -50, $5) ON CONFLICT (request_id) DO NOTHING RETURNING request_id`,
    [requestId, id, scene.id, question.versionId, score]);
    if (!inserted.rows.length) throw new AppError(409, '提示識別碼已使用。請重新整理畫面。');
    await tx.query('UPDATE training_sessions SET score = $2 WHERE id = $1', [id, score]);
    return { riskId: question.id, training: await snapshot(tx, { ...session, score }) };
  });
}

export async function submitAnswer(
  db: Database, owner: string, id: string, versionId: string, choiceId: string, requestId: string,
) {
  return db.transaction(async (tx) => {
    const session = await ownedSession(tx, owner, id, true);
    const questions = await questionsFor(tx, id);
    const question = questions.find((q) => q.versionId === versionId);
    const choice = question?.choices.find((c) => c.id === choiceId);
    if (!question || !choice) throw new AppError(400, '題目版本或處置選項無效。');
    const allEvents = await eventsFor(tx, id);
    const { rows: [previous] } = await tx.query<EventRow>(
      'SELECT * FROM answer_events WHERE session_id = $1 AND request_id = $2', [id, requestId]);
    if (previous) {
      if (previous.version_id !== versionId || previous.choice_id !== choiceId) {
        throw new AppError(409, '這個作答識別碼已對應另一個選項。');
      }
      return { event: eventView(previous, question), training: await snapshot(tx, session) };
    }
    const attempts = allEvents.filter((event) => event.version_id === versionId);
    if (attempts.some((event) => event.correct)) throw new AppError(409, '這項風險已完成。重新整理可同步最新進度。');
    const scene = runningScene(await scenesFor(tx, id), question.sceneId);
    const hints = await hintsFor(tx, id);
    const hinted = hints.some((hint) => hint.version_id === versionId);
    const correct = choiceId === question.correctChoiceId;
    // Older uncharged hints retain their original reduced award.
    const legacyHint = hints.some((hint) => hint.version_id === versionId && !hint.charged);
    const score = session.score + (correct ? (legacyHint ? 50 : 100) : -20);
    const now = Date.now();
    const { rows: [event] } = await tx.query<EventRow>(`INSERT INTO answer_events (
      id, request_id, session_id, scene_session_id, version_id, choice_id, choice_text, correct, hinted,
      attempt, elapsed_seconds, delta, score, submitted_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    ON CONFLICT (request_id) DO NOTHING RETURNING *`, [
      randomUUID(), requestId, id, scene.id, versionId, choiceId, choice.text, correct, hinted,
      attempts.length + 1, Math.floor(elapsedMs(scene, now) / 1000), score - session.score, score, new Date(now).toISOString(),
    ]);
    if (!event) throw new AppError(409, '作答識別碼已使用。請重新整理畫面。');
    const completed = new Set([...allEvents, event].filter((e) => e.correct).map((e) => e.version_id));
    if (correct && questions.filter((q) => q.sceneId === scene.scene_id).every((q) => completed.has(q.versionId))) {
      await stopScene(tx, scene, now, true);
    }
    const finished = completed.size === questions.length ? new Date(now) : null;
    await tx.query('UPDATE training_sessions SET score = $2, finished_at = $3 WHERE id = $1', [id, score, finished?.toISOString() ?? null]);
    return { event: eventView(event, question), training: await snapshot(tx, { ...session, score, finished_at: finished }) };
  });
}

export async function learningData(db: Database, owner: string, id: string, eventId?: string) {
  return db.transaction(async (tx) => {
    const session = await ownedSession(tx, owner, id, true);
    const data = await sessionData(tx, session);
    if (eventId) {
      const event = data.events.find((e) => e.id === eventId);
      if (!event) throw new AppError(404, '找不到可追問的作答。');
      return {
        nickname: session.nickname,
        questions: data.questions.filter((q) => q.versionId === event.versionId),
        events: data.events.filter((e) => e.versionId === event.versionId && e.attempt <= event.attempt),
        hints: data.hints.filter((hint) => hint.version_id === event.versionId),
      };
    }
    if (!session.finished_at) throw new AppError(409, '完成所有場景後即可開啟結案報告及綜合追問。');
    return { ...data, nickname: session.nickname };
  });
}

export type LearningData = Awaited<ReturnType<typeof learningData>>;
