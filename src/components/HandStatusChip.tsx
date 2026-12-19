import type { Snapshot } from '../game/Game';

export function HandStatusChip({ snap }: { snap: Snapshot }) {
  const map = {
    off: snap.camera === 'error' ? ['bad', 'Camera unavailable, mouse active'] : ['idle', 'Mouse controls'],
    loading: ['wait', 'Loading hand tracking…'],
    searching: ['wait', 'Show your hand to the camera'],
    tracking: ['ok', 'Hand tracked, pinch to grab'],
    pinching: ['pinch', 'Pinching'],
  } as const;
  const [cls, label] = map[snap.hand];
  return (
    <div className={`chip chip-${cls}`} role="status">
      <span className="chip-led" />
      {label}
    </div>
  );
}
