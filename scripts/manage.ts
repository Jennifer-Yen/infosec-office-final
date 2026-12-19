import 'dotenv/config';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { SCENES } from '../src/data/gameData';
import { openDatabase } from '../server/db';
import { checkGemini, draftScenario } from '../server/learning';
import { importMaterials } from '../server/materials';
import { importQuestionBank } from '../server/questionBank';

const [command, sceneId, topic, output] = process.argv.slice(2);
const scene = SCENES.find((item) => item.id === sceneId);
if (command === 'ai-check') {
  try {
    const result = await checkGemini();
    console.log(`Gemini 驗證通過：${result.generation} 可回傳結構化摘要，${result.embedding} 可產生 ${result.dimensions} 維文件與查詢向量。`);
  } catch (error) {
    const status = (error as { status?: number })?.status;
    console.error(!process.env.GEMINI_API_KEY
      ? '請先在 .env 設定 GEMINI_API_KEY。'
      : `Gemini 驗證失敗${Number.isInteger(status) ? `（HTTP ${status}）` : ''}。請核對模型存取權、金鑰、配額及網路。`);
    process.exitCode = 1;
  }
} else {
  if (command !== 'import' && (command !== 'draft' || !scene || !topic || !output || [...topic].length > 120)) {
    throw new Error('用法：npm run bank:import 或 npm run scenario:draft -- <entrance|public|personal> "<主題>" <草稿.json>');
  }
  const db = await openDatabase();
  try {
    if (command === 'import') {
      const versions = await importQuestionBank(db);
      await importMaterials(db);
      console.log(`已匯入正式題目版本：${versions.join('、')}`);
    } else {
      await importMaterials(db);
      const draft = await draftScenario(db, scene.id, topic);
      await writeFile(resolve(output), `${JSON.stringify(draft, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
      console.log(`草稿已存至 ${resolve(output)}，等待人工審核。`);
    }
  } finally {
    await db.close();
  }
}
