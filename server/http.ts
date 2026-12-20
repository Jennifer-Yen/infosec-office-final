import express, { type Request, type Response } from 'express';
import { randomBytes } from 'node:crypto';
import { openDatabase, type Database } from './db.js';
import { askQuestion, getReport } from './learning.js';
import { importMaterials } from './materials.js';
import { importQuestionBank } from './questionBank.js';
import { AppError, changeTimer, createPlayer, playerId, readTraining, requestHint, startTraining, submitAnswer, pauseSessionScenes } from './training.js';

const cookieName = 'infosec_player';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const stringField = (value: unknown, limit: number, error: string) => {
  if (typeof value !== 'string' || !value.trim() || [...value.trim()].length > limit) throw new AppError(400, error);
  return value.trim();
};
const identifier = (value: unknown) => {
  if (typeof value !== 'string' || !uuid.test(value)) throw new AppError(400, '缺少有效的操作識別碼。');
  return value.toLowerCase();
};

async function setup() {
  const db = await openDatabase();
  try {
    const versionIds = await importQuestionBank(db);
    await importMaterials(db);
    return { db, versionIds };
  } catch (error) {
    await db.close();
    throw error;
  }
}

function assertSameOrigin(req: Request) {
  const origin = req.get('origin');
  const fetchSite = req.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') throw new AppError(403, '來源驗證失敗。');
  if (!origin) return;
  try {
    const expected = process.env.APP_ORIGIN;
    if (expected ? origin === expected : new URL(origin).host === req.get('host')) return;
  } catch {
    // Deny an invalid Origin header.
  }
  throw new AppError(403, '來源驗證失敗。');
}

async function dispatch(db: Database, versionIds: string[], req: Request, res: Response) {
  const body = req.body ?? {};
  const token = req.get('cookie')?.split(';').map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  const owner = await playerId(db, token);
  if (body.op === 'sign-out') {
    if (owner) await db.transaction(async (tx) => {
      await tx.query('SELECT id FROM players WHERE id = $1 FOR UPDATE', [owner]);
      const sessions = await tx.query<{ id: string }>('SELECT id FROM training_sessions WHERE player_id = $1 FOR UPDATE', [owner]);
      for (const session of sessions.rows) {
        await pauseSessionScenes(tx, session.id);
      }
      await tx.query('UPDATE players SET token_hash = $2 WHERE id = $1', [owner, randomBytes(32).toString('hex')]);
    });
    res.clearCookie(cookieName, { path: '/api', httpOnly: true, sameSite: 'strict',
      secure: !!process.env.VERCEL || req.secure || process.env.COOKIE_SECURE === '1' });
    return { ready: true };
  }
  if (body.op === 'identity') {
    if (!owner) {
      res.cookie(cookieName, await createPlayer(db), {
        httpOnly: true, sameSite: 'strict', secure: !!process.env.VERCEL || req.secure || process.env.COOKIE_SECURE === '1',
        maxAge: 180 * 86400 * 1000, path: '/api',
      });
    }
    return { ready: true };
  }
  if (!owner) throw new AppError(401, '匿名身分已失效。請回首頁開始新的訓練。');
  const id = identifier(body.sessionId);
  switch (body.op) {
    case 'start': {
      const nickname = stringField(body.nickname, 24, '請輸入 1 至 24 字的暱稱。');
      if (/[\u0000-\u001f\u007f]/.test(nickname)) throw new AppError(400, '暱稱含有無效字元。');
      return startTraining(db, owner, id, nickname, versionIds);
    }
    case 'read':
      return readTraining(db, owner, id);
    case 'start-scene':
    case 'pause-scene':
      return changeTimer(db, owner, id, stringField(body.sceneId, 24, '請選擇場景。'), body.op === 'start-scene',
        { token: body.timerToken === undefined ? undefined : identifier(body.timerToken) });
    case 'heartbeat':
      return changeTimer(db, owner, id, stringField(body.sceneId, 24, '請選擇場景。'), false,
        { token: identifier(body.timerToken), heartbeat: true });
    case 'hint':
      return requestHint(db, owner, id, stringField(body.sceneId, 24, '請選擇場景。'), identifier(body.requestId));
    case 'answer':
      return submitAnswer(db, owner, id, stringField(body.versionId, 80, '請指定題目版本。'),
        stringField(body.choiceId, 5, '請選擇處置方式。'), identifier(body.requestId));
    case 'ask':
      return askQuestion(db, owner, id, stringField(body.question, 500, '追問需在 1 至 500 字之間。'),
        body.eventId === undefined ? undefined : identifier(body.eventId), body.history ?? []);
    case 'report':
      return getReport(db, owner, id, body.retry === true);
    default:
      throw new AppError(400, '無法辨識這項操作。');
  }
}

export function createApp(injected?: { db: Database; versionIds: string[] }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('query parser', false);
  app.use('/api', (_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    next();
  });
  let ready: ReturnType<typeof setup> | undefined;
  app.locals.closeTrainingDatabase = async () => {
    const pending = ready;
    ready = undefined;
    if (pending) await pending.then(({ db }) => db.close()).catch(() => {});
  };
  app.post('/api/training', express.json({ limit: '48kb' }), async (req, res) => {
    try {
      assertSameOrigin(req);
      if (!req.is('application/json')) throw new AppError(415, '請使用 JSON 送出資料。');
      const { db, versionIds } = injected ?? await (ready ??= setup().catch((error) => {
        ready = undefined;
        console.error('Training database initialization failed:', (error as Error).message);
        throw error;
      }));
      res.json(await dispatch(db, versionIds, req, res));
    } catch (error) {
      if (error instanceof AppError) {
        res.status(error.status).json({ error: error.message });
      } else {
        console.error('Training storage or service request failed for:', typeof req.body?.op === 'string' &&
          /^[a-z-]{1,24}$/.test(req.body.op) ? req.body.op : 'unknown');
        res.status(503).json({ error: '目前無法確認儲存或載入結果。請重試。' });
      }
    }
  });
  app.all('/api/training', (_req, res) => res.status(405).set('Allow', 'POST').json({ error: '請使用 POST。' }));
  app.use((error: { status?: number }, _req: Request, res: Response, _next: express.NextFunction) => {
    res.status(error.status === 413 ? 413 : 400).json({ error: '請求格式錯誤或超出長度限制。' });
  });
  return app;
}
