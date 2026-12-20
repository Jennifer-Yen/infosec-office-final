import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readSheet } from 'read-excel-file/node';
import { SCENES } from '../src/data/gameData.js';
import { TAG_LABELS } from '../src/data/riskTags.js';
import type { RiskQuestion } from '../src/types/game.js';
import type { Database } from './db.js';

export type Question = RiskQuestion & {
  riskTags: string[];
  correctChoiceId: string;
  correctExplanation: string;
  incorrectExplanation: string;
  knowledgeTip: string;
};

export const workbookPath = process.env.VERCEL
  ? resolve('server/data/DataSet.xlsx')
  : fileURLToPath(new URL('./data/DataSet.xlsx', import.meta.url));

export async function readQuestionBank(path = workbookPath): Promise<Question[]> {
  const [header, ...rows] = await readSheet(path, 'RiskQuestions');
  const headers = new Map(header.map((name, position) => [String(name), position]));
  const approved = new Map<string, { version: number; question: Question }>();
  const seenVersions = new Set<string>();
  rows.forEach((row, index) => {
    if (row.every((value) => value === null)) return;
    const cell = (key: string) => {
      const col = headers.get(key);
      if (col === undefined) throw new Error(`缺少欄位 ${key}`);
      return row[col];
    };
    const text = (key: string) => String(cell(key) ?? '').trim();
    const status = text('reviewStatus');
    if (status === 'draft' || status === 'retired') return;
    const id = text('id');
    const sceneId = text('sceneId');
    const version = Number(text('version'));
    const versionId = `${id}@${version}`;
    const type = text('type') as Question['type'];
    const riskTags = [...new Set(text('riskTags').split(',').map((tag) => tag.trim()).filter(Boolean))];
    const choices = ['a', 'b', 'c'].map((choiceId, c) => ({
      id: choiceId,
      text: text(`choice_${c + 1}_text`),
      correct: text(`choice_${c + 1}_isCorrect`).toLowerCase() === 'true',
    }));
    const correct = choices.filter((choice) => choice.correct);
    const coords = Object.fromEntries(['x', 'y', 'width', 'height'].map((key) =>
      [key, text(key) ? Number(cell(key)) : NaN])) as Pick<Question, 'x' | 'y' | 'width' | 'height'>;
    const question: Question = {
      id, versionId, sceneId, type, riskTags, ...coords,
      title: text('title'),
      description: text('description'),
      choices: choices.map(({ id: choiceId, text: choiceText }) => ({ id: choiceId, text: choiceText })),
      correctChoiceId: correct[0]?.id,
      correctExplanation: text('correctExplanation'),
      incorrectExplanation: text('incorrectExplanation'),
      knowledgeTip: text('knowledgeTip'),
      label: text('label') || text('title'),
      objectImage: text('objectImage') || undefined,
    };
    if (status !== 'approved' || !/^[a-z][a-z0-9_]*$/.test(id) || !SCENES.some((s) => s.id === sceneId) ||
        !Number.isSafeInteger(version) || version < 1 || seenVersions.has(versionId) || !riskTags.length ||
        riskTags.some((tag) => !Object.hasOwn(TAG_LABELS, tag)) ||
        !['Password', 'Social Engineering', 'Physical Security', 'Data Protection'].includes(type) ||
        ![question.title, question.description, question.correctExplanation, question.incorrectExplanation,
          question.knowledgeTip, ...question.choices.map((choice) => choice.text)].every(Boolean) ||
        correct.length !== 1 || Object.values(coords).some((n) => !Number.isFinite(n) || n < 0 || n > 1) ||
        !coords.width || !coords.height ||
        (question.objectImage && !/^\/pictures\/[a-z0-9_.-]+$/i.test(question.objectImage))) {
      throw new Error(`Excel 第 ${index + 2} 列無法匯入（${versionId}）`);
    }
    seenVersions.add(versionId);
    if ((approved.get(id)?.version ?? 0) < version) approved.set(id, { version, question });
  });
  const questions = [...approved.values()].map((item) => item.question);
  if (questions.length !== 10 || SCENES.some((s, i) => questions.filter((q) => q.sceneId === s.id).length !== [3, 4, 3][i])) {
    throw new Error('正式題庫應包含三個場景共十題（3 / 4 / 3）');
  }
  return questions;
}

export async function importQuestionBank(db: Database, path?: string) {
  const questions = await readQuestionBank(path);
  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(384963106)');
    for (const question of questions) {
      await tx.query(`INSERT INTO question_versions (id, question_id, scene_id, review_status, content)
        VALUES ($1, $2, $3, 'approved', $4::jsonb) ON CONFLICT (id) DO NOTHING`,
      [question.versionId, question.id, question.sceneId, JSON.stringify(question)]);
      const { rows } = await tx.query<{ matches: boolean }>(
        'SELECT content = $2::jsonb AS matches FROM question_versions WHERE id = $1',
        [question.versionId, JSON.stringify(question)]);
      if (!rows[0]?.matches) {
        throw new Error(`${question.versionId} 的內容已變更，請增加 Excel 版本號後重新匯入`);
      }
    }
  });
  return questions.map((q) => q.versionId);
}

export function publicQuestion(question: Question, sessionId: string): RiskQuestion {
  const { id, versionId, sceneId, title, type, description, x, y, width, height, label, objectImage } = question;
  const order = (choiceId: string) => createHash('sha256').update(`${sessionId}:${versionId}:${choiceId}`).digest('hex');
  const choices = [...question.choices].sort((a, b) => order(a.id).localeCompare(order(b.id)));
  return { id, versionId, sceneId, title, type, description, x, y, width, height, label, objectImage, choices };
}
