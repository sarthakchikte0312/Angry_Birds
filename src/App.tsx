import { useEffect, useRef, useState } from 'react';
import { Game, type Snapshot } from './game/Game';
import { Hud } from './components/Hud';
import { MainMenu } from './components/MainMenu';
import { Overlay } from './components/Overlay';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);

  useEffect(() => {
    const g = new Game(canvasRef.current!, setSnap);
    setGame(g);
    return () => { g.destroy(); setGame(null); };
  }, []);

  const playing = snap && snap.status !== 'menu';

  return (
    <div className="app">
      <div className="stage">
        <canvas ref={canvasRef} className="canvas" />
        {game && snap && (
          <>
            {snap.status === 'menu' && <MainMenu game={game} snap={snap} />}
            {playing && <Hud game={game} snap={snap} />}
            {playing && snap.status !== 'playing' && <Overlay game={game} snap={snap} />}
          </>
        )}
      </div>
    </div>
  );
}
