import type { Game, Snapshot } from '../game/Game';

export function Overlay({ game, snap }: { game: Game; snap: Snapshot }) {
  if (snap.status === 'paused') {
    return (
      <div className="overlay">
        <div className="card">
          <h2>Paused</h2>
          <div className="row">
            <button className="btn big go" onClick={() => game.togglePause()}>Resume</button>
            <button className="btn big" onClick={() => game.restart()}>Restart level</button>
            <button className="btn big" onClick={() => game.toMenu()}>Main menu</button>
          </div>
        </div>
      </div>
    );
  }
  if (snap.status === 'won') {
    const finished = !snap.hasNext;
    return (
      <div className="overlay">
        <div className="card">
          <h2>{finished ? 'Every pig is toast!' : 'Level complete'}</h2>
          <div className="stars" aria-label={`${snap.stars} of 3 stars`}>
            {[1, 2, 3].map((n) => <span key={n} className={n <= snap.stars ? 'star lit' : 'star'} style={{ animationDelay: `${n * 0.18}s` }}>★</span>)}
          </div>
          <p className="big-score">{snap.score.toLocaleString()}</p>
          <p className="sub">{snap.bonus > 0 ? `Includes +${snap.bonus.toLocaleString()} for unused birds` : 'No birds to spare this time'}</p>
          <div className="row">
            {snap.hasNext && <button className="btn big go" onClick={() => game.nextLevel()}>Next level</button>}
            <button className="btn big" onClick={() => game.restart()}>Play again</button>
            <button className="btn big" onClick={() => game.toMenu()}>Main menu</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="overlay">
      <div className="card">
        <h2>The pigs got away</h2>
        <p className="sub">{snap.pigsLeft} {snap.pigsLeft === 1 ? 'pig is' : 'pigs are'} still standing. Aim for the supports and the pigs themselves.</p>
        <div className="row">
          <button className="btn big go" onClick={() => game.restart()}>Try again</button>
          <button className="btn big" onClick={() => game.toMenu()}>Main menu</button>
        </div>
      </div>
    </div>
  );
}
