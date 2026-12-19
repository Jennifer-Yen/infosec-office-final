import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { AnswerEvent, ChatTurn, LearningFeedback, LearningReport, Training } from '../types/game';
import { bindSceneLifecycle } from '../utils/sceneLifecycle';
import { clearDiscussions } from '../utils/discussionStorage';

const sessionKey = 'infosec-training-v1';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function api<T>(op: string, payload: Record<string, unknown> = {}, options: { keepalive?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  const response = await fetch('/api/training', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, ...payload }),
    ...options,
  }).catch(() => { throw new ApiError(503, '目前無法確認儲存或載入結果。請重試。'); });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data || typeof data !== 'object' || !Object.keys(data).length) {
    throw new ApiError(response.ok ? 503 : response.status, data?.error || '系統目前無法載入資料，請稍後重試。');
  }
  return data as T;
}

function readSavedId() {
  try { return localStorage.getItem(sessionKey); } catch { return null; }
}

function saveId(id: string | null) {
  try {
    if (id) localStorage.setItem(sessionKey, id);
    else localStorage.removeItem(sessionKey);
  } catch {
    // The current page can still play if persistent browser storage is unavailable.
  }
}

function useTrainingState() {
  const [training, setTraining] = useState<Training | null>(null);
  const [savedId] = useState(readSavedId);
  const [loading, setLoading] = useState(!!savedId);
  const [restoreError, setRestoreError] = useState('');
  const startRequest = useRef<string | null>(null);
  const restoring = useRef<Promise<void> | null>(null);
  const mutationEpoch = useRef(0);
  const pendingMutations = useRef(0);
  const [timerNotice, setTimerNotice] = useState('');

  function synchronize(id = training?.id ?? readSavedId(), pauseRunning = false) {
    if (!id) return Promise.resolve();
    if (restoring.current) return restoring.current;
    setLoading(true);
    setRestoreError('');
    const epoch = ++mutationEpoch.current;
    pendingMutations.current++;
    restoring.current = api<Training>('read', { sessionId: id }).then(async (result) => {
      if (pauseRunning && result.activeSceneId) {
        result = await api<Training>('pause-scene', { sessionId: id, sceneId: result.activeSceneId, timerToken: result.activeTimerToken ?? undefined });
        setTimerNotice('已恢復儲存紀錄，上一段計時已暫停。按「繼續排查」後才會繼續計時。');
      }
      if (epoch === mutationEpoch.current) setTraining(result);
    }).catch((error: ApiError) => {
      if (error.status === 401 || error.status === 404 || error.status === 400) saveId(null);
      setRestoreError(error.message);
    }).finally(() => {
      setLoading(false);
      restoring.current = null;
      pendingMutations.current--;
    });
    return restoring.current;
  }

  useEffect(() => { if (savedId) void synchronize(savedId, true); }, [savedId]);
  useEffect(() => {
    if (!training?.activeSceneId || !training.activeTimerToken) return;
    const sessionId = training.id;
    const sceneId = training.activeSceneId;
    const timerToken = training.activeTimerToken;
    let suspended = false;
    let heartbeatPending = false;
    let pauseTask: Promise<void> | undefined;
    const payload = { sessionId, sceneId, timerToken };
    function pause() {
      if (suspended) return;
      suspended = true;
      const epoch = ++mutationEpoch.current;
      setTimerNotice('已因切換分頁或離開而暫停，按「繼續排查」後才會繼續計時。');
      pauseTask = api<Training>('pause-scene', payload, { keepalive: true }).then((result) => {
        if (epoch === mutationEpoch.current) setTraining(result);
      }).catch(() => {
        setTimerNotice('暫停尚未確認儲存；重新連線後將同步，後端會限制中斷期間的計時。');
      });
    }
    const unbind = bindSceneLifecycle(document, window, { pause,
      restore: () => { if (suspended) void (pauseTask ?? Promise.resolve()).then(() => synchronize(sessionId, true)); },
      leave: () => {
      // A duplicate is safe: the timer token cannot stop a later run.
        navigator.sendBeacon?.('/api/training', new Blob([JSON.stringify({ op: 'pause-scene', ...payload })], { type: 'application/json' }));
      },
    });
    const heartbeat = window.setInterval(() => {
      if (suspended || heartbeatPending || pendingMutations.current || document.visibilityState !== 'visible') return;
      heartbeatPending = true;
      const epoch = mutationEpoch.current;
      void api<Training>('heartbeat', payload, { signal: AbortSignal.timeout(8000) }).then((result) => {
        if (epoch !== mutationEpoch.current || suspended) return;
        setTraining(result);
        setTimerNotice(result.activeSceneId === sceneId ? '' : '計時連線已中斷，已自動暫停。按「繼續排查」重新開始。');
      }).catch(() => {
        if (!suspended) setTimerNotice('計時儲存連線不穩，正在重試；若持續中斷將自動暫停。');
      }).finally(() => { heartbeatPending = false; });
    }, 10_000);
    return () => {
      window.clearInterval(heartbeat);
      unbind();
    };
  }, [training?.id, training?.activeSceneId, training?.activeTimerToken]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if ((event.key === sessionKey && event.newValue === null) || event.key === null) {
        setTraining(null);
        setRestoreError('');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  async function startTraining(nickname: string) {
    ++mutationEpoch.current;
    pendingMutations.current++;
    try {
      const id = startRequest.current ??= crypto.randomUUID();
      await api('identity');
      const result = await api<Training>('start', { sessionId: id, nickname });
      saveId(result.id);
      setTraining(result);
      startRequest.current = null;
      return result;
    } finally { pendingMutations.current--; }
  }

  async function endDeviceSession() {
    ++mutationEpoch.current;
    pendingMutations.current++;
    try {
      await api('sign-out');
      clearDiscussions();
      saveId(null);
      setTraining(null);
      setRestoreError('');
      startRequest.current = null;
    } finally { pendingMutations.current--; }
  }

  async function timer(sceneId: string, start: boolean) {
    const epoch = ++mutationEpoch.current;
    pendingMutations.current++;
    try {
      const result = await api<Training>(start ? 'start-scene' : 'pause-scene', { sessionId: training?.id, sceneId });
      if (epoch === mutationEpoch.current) setTraining(result);
      setTimerNotice('');
      return result;
    } finally { pendingMutations.current--; }
  }

  async function hint(sceneId: string, requestId: string) {
    const epoch = ++mutationEpoch.current;
    pendingMutations.current++;
    try {
      const result = await api<{ training: Training; riskId: string }>('hint', { sessionId: training?.id, sceneId, requestId });
      if (epoch === mutationEpoch.current) setTraining(result.training);
      return result.riskId;
    } finally { pendingMutations.current--; }
  }

  async function answer(versionId: string, choiceId: string, requestId: string) {
    const epoch = ++mutationEpoch.current;
    pendingMutations.current++;
    try {
      const result = await api<{ training: Training; event: AnswerEvent }>('answer', {
        sessionId: training?.id, versionId, choiceId, requestId,
      });
      if (epoch === mutationEpoch.current) setTraining(result.training);
      return result.event;
    } finally { pendingMutations.current--; }
  }

  const ask = (question: string, eventId?: string, history: ChatTurn[] = [], signal?: AbortSignal) =>
    api<LearningFeedback>('ask', { sessionId: training?.id, question, eventId, history }, { signal });
  const getReport = (retry = false) => api<LearningReport>('report', { sessionId: training?.id, retry });

  return {
    training, loading, restoreError, timerNotice, canRestore: !!readSavedId(), synchronize, startTraining, endDeviceSession, timer, hint, answer, ask, getReport,
    questions: training?.questions ?? [],
    completedRiskIds: training?.completedRiskIds ?? [],
    sceneTimes: training?.sceneTimes ?? {},
    score: training?.score ?? 0,
    isAllCompleted: training?.finished ?? false,
  };
}

const GameContext = createContext<ReturnType<typeof useTrainingState> | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const game = useTrainingState();
  return <GameContext.Provider value={game}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used within a GameProvider');
  return context;
}
