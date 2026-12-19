import { useState } from 'react';
import type { Game, Snapshot } from '../game/Game';
import { LEVELS } from '../game/levels';
import { sfx } from '../game/audio';

type Mode = 'camera' | 'mouse';

export function MainMenu({ game, snap }: { game: Game; snap: Snapshot }) {
  const [mode, setMode] = useState<Mode>('camera');
  const { progress } = snap;

  const play = (level: number) => {
    sfx.unlock();
    if (mode === 'camera') void game.enableCamera();
    else game.disableCamera();
    game.startLevel(level);
  };

  return (
    <div className="overlay menu">
      <div className="card menu-card">
        <h1>Gesture Birds</h1>
        <p className="tag">Fling birds with a pinch of your fingers.</p>

        <div className="modes" role="radiogroup" aria-label="Control mode">
          <button role="radio" aria-checked={mode === 'camera'} className={`mode ${mode === 'camera' ? 'sel' : ''}`} onClick={() => setMode('camera')}>
            <span className="mode-ico">🤏</span>
            <strong>Hand tracking</strong>
            <small>Uses your webcam. Video stays in your browser.</small>
          </button>
          <button role="radio" aria-checked={mode === 'mouse'} className={`mode ${mode === 'mouse' ? 'sel' : ''}`} onClick={() => setMode('mouse')}>
            <span className="mode-ico">🖱</span>
            <strong>Mouse or touch</strong>
            <small>Drag the bird back and let go.</small>
          </button>
        </div>

        <ol className="steps">
          <li><b>Pinch</b> thumb and index finger next to the bird.</li>
          <li><b>Pull</b> your hand back to stretch the sling and aim.</li>
          <li><b>Open</b> your fingers to launch. Pinch again mid-flight for a special power.</li>
        </ol>

        <div className="levels">
          {LEVELS.map((l, i) => {
            const locked = i > progress.unlocked;
            return (
              <button key={l.name} className="level" disabled={locked} onClick={() => play(i)} aria-label={`Level ${i + 1}: ${l.name}${locked ? ' (locked)' : ''}`}>
                <span className="level-n">{locked ? '🔒' : i + 1}</span>
                <span className="level-name">{l.name}</span>
                <span className="level-stars">
                  {[1, 2, 3].map((n) => <span key={n} className={n <= progress.stars[i] ? 'lit' : ''}>★</span>)}
                </span>
              </button>
            );
          })}
        </div>
        <button className="btn big go play" onClick={() => play(progress.unlocked)}>
          {progress.unlocked === 0 && progress.stars[0] === 0 ? 'Start playing' : `Continue at level ${progress.unlocked + 1}`}
        </button>
        <p className="keys">Keys: Space = special power, P = pause, R = restart</p>
      </div>
    </div>
  );
}
