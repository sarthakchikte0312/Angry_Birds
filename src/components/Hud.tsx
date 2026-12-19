import type { Game, Snapshot } from '../game/Game';
import { BirdDot } from './BirdDot';
import { HandStatusChip } from './HandStatusChip';

export function Hud({ game, snap }: { game: Game; snap: Snapshot }) {
  const camOn = snap.camera === 'ready' || snap.camera === 'loading';
  return (
    <>
      <div className="hud-top">
        <div className="panel hud-level">
          <strong>{snap.level + 1}. {snap.levelName}</strong>
          <span className="hud-pigs">🐷 {snap.pigsLeft}/{snap.pigsTotal}</span>
        </div>
        <div className="panel hud-score" aria-live="polite">{snap.score.toLocaleString()}</div>
        <div className="hud-buttons">
          <button className="btn icon" onClick={() => game.togglePause()} title="Pause (P)" aria-label="Pause">⏸</button>
          <button className="btn icon" onClick={() => game.restart()} title="Restart (R)" aria-label="Restart level">↻</button>
          <button className="btn icon" onClick={() => game.toggleMute()} title="Sound" aria-label="Toggle sound">{snap.muted ? '🔇' : '🔊'}</button>
          <button className={`btn icon ${camOn ? 'on' : ''}`} onClick={() => game.toggleCamera()} title="Camera and hand tracking" aria-label="Toggle camera">📷</button>
          {camOn && (
            <button className={`btn icon ${snap.showVideo ? 'on' : ''}`} onClick={() => game.toggleVideo()} title="Show camera as background" aria-label="Toggle camera background">🖼</button>
          )}
          <button className="btn icon" onClick={() => game.toMenu()} title="Menu" aria-label="Main menu">☰</button>
        </div>
      </div>
      <div className="hud-bottom">
        <HandStatusChip snap={snap} />
        <div className="panel hud-queue" aria-label="Birds left">
          {snap.queue.length === 0 ? <em>No birds left</em> : snap.queue.map((k, i) => <BirdDot key={i} kind={k} />)}
        </div>
        <div className="panel hud-hint">{snap.camera === 'error' && snap.cameraError ? snap.cameraError : snap.levelHint}</div>
      </div>
    </>
  );
}
