/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { GameProvider, useGame } from './store/GameContext';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { ScenePage } from './pages/ScenePage';
import { SummaryPage } from './pages/SummaryPage';
import { TrainingTutorial } from './components/TrainingTutorial';

type Page = { name: 'home' | 'map' | 'summary' | 'tutorial' } | { name: 'scene'; sceneId: string };

function GameRouter() {
  const [page, setPage] = useState<Page>({ name: 'home' });
  const { training, startTraining } = useGame();
  useEffect(() => { window.scrollTo(0, 0); }, [page]);
  useEffect(() => { if (!training) setPage({ name: 'home' }); }, [training]);

  const home = () => setPage({ name: 'home' });
  const map = () => setPage({ name: 'map' });
  const summary = () => setPage({ name: 'summary' });
  const scene = (sceneId: string) => setPage({ name: 'scene', sceneId });

  switch (page.name) {
    case 'home':
      return <HomePage onStart={async (nickname) => { await startTraining(nickname); setPage({ name: 'tutorial' }); }}
        onResume={() => training?.finished ? summary() : training?.activeSceneId ? scene(training.activeSceneId) : map()} />;
    case 'map':
      return <MapPage onSelectScene={scene} onBack={home} onComplete={summary}
        onTutorial={() => setPage({ name: 'tutorial' })} />;
    case 'tutorial':
      return <TrainingTutorial onComplete={map} />;
    case 'scene':
      return <ScenePage key={page.sceneId} sceneId={page.sceneId} onBack={map} />;
    case 'summary':
      return <SummaryPage onRestart={home} onBack={map} />;
  }
}

export default function App() {
  return (
    <GameProvider>
      <div className="w-full min-h-screen overflow-x-hidden font-sans selection:bg-indigo-100 selection:text-indigo-900 bg-[#F8FAFC]">
        <GameRouter />
      </div>
    </GameProvider>
  );
}
