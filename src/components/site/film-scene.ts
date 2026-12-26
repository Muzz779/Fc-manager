import { CELL, fitGrains } from "@/lib/grain-layout";

/**
 * Where every grain is, worked out from the scroll position alone. Nothing here remembers the last frame,
 * so the film runs backwards, and lands right when someone jumps into the middle of it.
 */
export interface Spot { x: number; y: number; size: number; heading: number }
export interface Grain { gold: boolean; heap: Spot; sorted: Spot; stack: Spot; hero: number; go: number; hop: number; look: number; col: number; row: number }
export interface Scene { grains: Grain[]; focus: { x: number; y: number }; zoom: number; plot: { left: number; width: number; base: number; top: number; markX: number; lo: number; hi: number }; splitX: number }
export interface Box { x: number; y: number; w: number; h: number }
/** `lean` is the way the grain points in its picture, in degrees. */
interface HeroSpot { x: number; y: number; gold: boolean; lean: number }

/** As parts of the stage. The headline keeps the left on wide screens and the top on tall ones. */
const HERO_WIDE: HeroSpot[] = [
  { x: 0.8, y: 0.24, gold: true, lean: -22 }, { x: 0.665, y: 0.78, gold: true, lean: 33 }, { x: 0.99, y: 0.6, gold: true, lean: -68 },
  { x: 0.9, y: 0.985, gold: false, lean: -22 }, { x: 1.03, y: 0.06, gold: false, lean: 40 }, { x: 0.41, y: 1.07, gold: true, lean: 50 },
];
const HERO_TALL: HeroSpot[] = [
  { x: 0.7, y: 0.56, gold: true, lean: -22 }, { x: 1.03, y: 0.985, gold: true, lean: 33 }, { x: 0.06, y: 0.63, gold: false, lean: -22 }, { x: 1.08, y: 0.27, gold: true, lean: 50 },
];

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The same scatter for everyone, every time. */
function seeded(seed: number) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Drop `n` points in a box, as far apart as they will go, clear of anything already there. */
function scatter(rand: () => number, n: number, box: [number, number, number, number], taken: { x: number; y: number; r: number }[], want: number, clear?: (x: number, y: number) => boolean) {
  const out: { x: number; y: number }[] = [];
  let gap = want;
  while (out.length < n) {
    let placed = false;
    for (let k = 0; k < 60 && !placed; k++) {
      const x = mix(box[0], box[2], rand()), y = mix(box[1], box[3], rand());
      // The opening shot shows six grains and the headline printed on the ground, and nothing else.
      if ((!clear || clear(x, y)) && out.every((o) => Math.hypot(o.x - x, (o.y - y) * 1.15) > gap) && taken.every((o) => Math.hypot(o.x - x, o.y - y) > o.r)) { out.push({ x, y }); placed = true; }
    }
    if (!placed) gap *= 0.94;
  }
  return out;
}

/** Does a grain of this size, lying here, cover any of the words? */
export function covers(x: number, y: number, lean: number, size: number, words: Box[]) {
  const a = (lean * Math.PI) / 180;
  for (let k = -5; k <= 5; k++) {
    const t = k / 5, px = x + Math.cos(a) * t * size * 0.5, py = y + Math.sin(a) * t * size * 0.5, r = size * (0.2 * Math.sqrt(1 - t * t) + 0.025);
    if (words.some((b) => Math.hypot(px - clamp(px, b.x, b.x + b.w), py - clamp(py, b.y, b.y + b.h)) < r)) return true;
  }
  return false;
}
/** The nearest place to the one asked for where the words can still be read. */
function beside(x: number, y: number, lean: number, size: number, words: Box[]) {
  for (let r = 0; r < size * 2; r += 6) for (let k = 0; k < (r ? 24 : 1); k++) {
    const a = (k / 24) * Math.PI * 2, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
    if (!covers(nx, ny, lean, size, words)) return { x: nx, y: ny };
  }
  return { x, y };
}

/** Phones, and tablets held upright. */
export const isTall = (W: number, H: number) => W < 760 || W / H < 0.95;

export function buildScene(values: number[], floor: number, W: number, H: number, words: Box[] = []): Scene {
  const tall = isTall(W, H);
  const heroes = tall ? HERO_TALL : HERO_WIDE;
  const size = clamp(Math.sqrt((W * H) / 50) * 0.62, 40, 104);
  const heroSize = tall ? Math.min(W * 0.72, H * 0.42) : Math.min(W * 0.36, H * 0.62);
  const zoom = heroSize / size;
  const focus = { x: W * (tall ? 0.5 : 0.56), y: H * 0.62 };
  const rand = seeded(20);
  const n = values.length;

  // The six in the opening shot are six of the fifty, seen close up.
  const taken: number[] = [];
  const bad = values.map((v, i) => [v, i]).filter(([v]) => v <= 0).map(([, i]) => i);
  const good = values.map((v, i) => [v, i]).filter(([v]) => v > 0).map(([, i]) => i);
  const heroOf = new Map<number, number>();
  heroes.forEach((h, k) => { const from = h.gold ? good : bad; const i = from[(k * 7 + 3) % from.length]; if (!taken.includes(i)) { taken.push(i); heroOf.set(i, k); } });

  const close = heroes.map((h) => { const at = beside(h.x * W, h.y * H, h.lean, heroSize, words); return { x: focus.x + (at.x - focus.x) / zoom, y: focus.y + (at.y - focus.y) / zoom }; });
  const shot = { x: focus.x + (W / 2 - focus.x) / zoom, y: focus.y + (H / 2 - focus.y) / zoom };
  const top = H * (tall ? 0.34 : 0.36), pad = size * 0.55;
  const rest = scatter(rand, n - heroOf.size, [pad, top, W - pad, H - size * 0.45], [
    ...close.map((c) => ({ ...c, r: size * 0.95 })),
  ], size * 1.25, (x, y) => Math.abs(x - shot.x) > W / 2 / zoom + size * 0.75 || Math.abs(y - shot.y) > H / 2 / zoom + size * 0.75);

  const splitX = W * (tall ? 0.42 : 0.4);
  const sideBox = (gold: boolean): [number, number, number, number] => (gold ? [splitX + size * 0.75, top, W - pad, H - size * 0.5] : [pad, top, splitX - size * 0.75, H - size * 0.5]);
  const sides = { gold: scatter(rand, good.length, sideBox(true), [], size * 1.2), chaff: scatter(rand, bad.length, sideBox(false), [], size * 1.2) };

  const width = Math.min(W - (tall ? 40 : 160), 1240), left = (W - width) / 2, tallness = H * (tall ? 0.42 : 0.5), base = H * (tall ? 0.86 : 0.88);
  const fit = fitGrains(values, 0, floor, width, tallness);
  const inset = left + (width - fit.cols * fit.pitch) / 2;

  let r = 0, g = 0, c = 0;
  const highest = Math.max(...fit.laid.stacks);
  const grains = values.map((v, i): Grain => {
    const gold = v > 0, hero = heroOf.get(i) ?? -1;
    const at = hero >= 0 ? close[hero] : rest[r++];
    const to = gold ? sides.gold[g++] : sides.chaff[c++];
    const { col, row } = fit.laid.spots[i];
    return {
      gold, hero, look: i, col, row,
      heap: { ...at, size, heading: 0 },
      sorted: { ...to, size, heading: 0 },
      stack: { x: inset + (col + 0.5) * fit.pitch, y: base - 2 - fit.size * CELL.sit - row * fit.rise, size: fit.size, heading: 0 },
      // The wind arrives from the right.
      go: 0.4 + (1 - at.x / W) * 0.07 + rand() * 0.035,
      hop: 0.7 + (row / highest) * 0.12 + rand() * 0.03,
    };
  });
  return { grains, focus, zoom, splitX, plot: { left, width, base, top: base - tallness, markX: inset + fit.laid.markCol * fit.pitch, lo: fit.laid.lo, hi: fit.laid.lo + fit.cols * fit.laid.w } };
}

/** One damped bounce. */
const land = (t: number) => (t < 0.72 ? smooth(t / 0.72) : 1 - Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.055);

/** `from` and `to` name the resting pictures, `air` is how far off the ground, and `turn` counts tumbles. */
export interface Pose { x: number; y: number; size: number; air: number; turn: number; stage: 0 | 1 | 2; t: number }

export function poseAt(s: Scene, g: Grain, p: number): Pose {
  const z = Math.exp(Math.log(s.zoom) * (1 - smooth(span(p, 0.03, 0.27))));
  const flat = (a: Spot): Pose => ({ x: s.focus.x + (a.x - s.focus.x) * z, y: s.focus.y + (a.y - s.focus.y) * z, size: a.size * z, air: 0, turn: 0, stage: 0, t: 0 });
  const windy = g.gold ? 0.13 : 0.17;
  if (p <= g.go) return flat(g.heap);
  if (p < g.go + windy) {
    const t = (p - g.go) / windy, e = g.gold ? land(t) : 1 - (1 - t) ** 2.2;
    const air = Math.sin(Math.PI * Math.min(1, t * (g.gold ? 1.12 : 1))) * (g.gold ? 0.75 : 1.25);
    // Husks are light. They swing on the way down.
    const sway = g.gold ? 0 : Math.sin(t * Math.PI * 3 + g.look) * (1 - t) * g.heap.size * 0.55;
    return { x: mix(g.heap.x, g.sorted.x, e), y: mix(g.heap.y, g.sorted.y, smooth(t)) + sway, size: g.heap.size, air: Math.max(0, air), turn: t * (g.gold ? 1 : 2), stage: 0, t };
  }
  if (p <= g.hop) return { x: g.sorted.x, y: g.sorted.y, size: g.sorted.size, air: 0, turn: 0, stage: 1, t: 0 };
  const t = span(p, g.hop, g.hop + 0.1);
  if (t < 1) return { x: mix(g.sorted.x, g.stack.x, smooth(Math.min(1, t * 1.25))), y: mix(g.sorted.y, g.stack.y, land(t)) - Math.sin(Math.PI * Math.min(1, t / 0.72)) * g.stack.size * 1.6, size: mix(g.sorted.size, g.stack.size, t), air: Math.max(0, Math.sin(Math.PI * Math.min(1, t / 0.72)) * 0.8), turn: Math.min(1, t / 0.72), stage: 1, t };
  return { x: g.stack.x, y: g.stack.y, size: g.stack.size, air: 0, turn: 0, stage: 2, t: 0 };
}
