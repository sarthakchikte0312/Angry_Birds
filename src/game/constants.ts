/** Logical world size. The canvas is always rendered at this size and scaled with CSS. */
export const W = 1280;
export const H = 720;
export const GROUND_Y = 640;
export const STEP = 1000 / 60; // fixed physics step (ms)

/** Slingshot geometry & feel */
export const SLING = { x: 230, y: 478 };
export const MAX_PULL = 120;
export const MIN_PULL = 14;
export const LAUNCH_K = 0.16; // pull distance (px) -> launch speed (px / step)
export const GRAB_RADIUS = 105;
