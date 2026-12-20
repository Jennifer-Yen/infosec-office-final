import type { RiskQuestion, Scene } from '../types/game.js';

export const PERSONAL_BACKGROUND_V2 = '/pictures/personal-v2-background.png';

export function usesPersonalLayoutV2(questions: RiskQuestion[]) {
  return questions.some((question) => question.sceneId === 'personal' &&
    question.objectImage?.startsWith('/pictures/personal-v2-'));
}

export function sceneArtwork(scene: Scene, questions: RiskQuestion[]) {
  if (scene.id === 'entrance' && questions.some((q) => q.sceneId === 'entrance' &&
      q.objectImage?.startsWith('/pictures/entrance-v2-'))) {
    return { image: scene.image, aligned: true };
  }
  if (scene.id === 'personal' && usesPersonalLayoutV2(questions)) {
    return { image: PERSONAL_BACKGROUND_V2, aligned: true };
  }
  if (scene.id === 'public' && questions.some((q) => q.sceneId === 'public' &&
      q.objectImage?.startsWith('/pictures/public-v2-'))) {
    return { image: '/pictures/public-v2-background.png', aligned: true };
  }
  return { image: scene.image, aligned: false };
}

export const SCENES: Scene[] = [
  {
    id: 'entrance',
    name: '公司出入口 Entrance',
    description: '這裡是公司的第一道防線，觀察人員進出是否有可疑之處。',
    image: '/pictures/entrance_background.png',
    thumbnail: '/pictures/entrance.png',
    hotspots: []
  },
  {
    id: 'public',
    name: '公共區域 Public Area',
    description: '人員頻繁流動的區域，資訊安全風險也相對較高，需特別留意。',
    image: '/pictures/public.png',
    thumbnail: '/pictures/public.png',
    hotspots: []
  },
  {
    id: 'personal',
    name: '個人辦公區 Personal Area',
    description: '員工最常待的地方，充滿了日常容易忽略的資安細節。',
    image: '/pictures/personal_background.png',
    thumbnail: '/pictures/personal.png',
    hotspots: []
  }
];
