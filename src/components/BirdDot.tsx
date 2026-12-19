import type { BirdKind } from '../game/types';

const NAMES: Record<BirdKind, string> = { red: 'Red', blue: 'Blue (splits)', yellow: 'Yellow (dash)', bomb: 'Bomb (explodes)' };

export function BirdDot({ kind }: { kind: BirdKind }) {
  return <span className={`dot dot-${kind}`} title={NAMES[kind]} aria-label={NAMES[kind]} />;
}
