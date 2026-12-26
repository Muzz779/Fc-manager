import { describe, expect, it } from "vitest";
import { buildScene, covers, poseAt, type Box } from "@/components/site/film-scene";

const values = Array.from({ length: 50 }, (_, i) => (i < 20 ? -900 + i * 40 : (i - 19) * 180));
const sizes: [number, number][] = [[1440, 836], [1920, 1016], [1280, 576], [390, 780], [360, 576], [820, 1116]];

describe("the opening film", () => {
  it.each(sizes)("shows no grain over the words at %d by %d", (W, H) => {
    const words: Box[] = [{ x: 20, y: 40, w: W * 0.56, h: H * 0.42 }, { x: 20, y: H - 150, w: Math.min(W * 0.6, 400), h: 120 }];
    const s = buildScene(values, -900, W, H, words);
    const lean = (W < 760 || W / H < 0.95) ? [-22, 33, -22, 50] : [-22, 33, -68, -22, 40, 50];
    for (const g of s.grains.filter((x) => x.hero >= 0)) {
      const p = poseAt(s, g, 0);
      expect(covers(p.x, p.y, lean[g.hero], p.size, words)).toBe(false);
    }
  });
  it("ends as the forecast, with every grain on its own spot", () => {
    const s = buildScene(values, -900, 1440, 836);
    const end = s.grains.map((g) => poseAt(s, g, 1));
    expect(end.every((p) => p.stage === 2 && p.air === 0)).toBe(true);
    expect(new Set(end.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)).size).toBe(50);
    s.grains.forEach((g, i) => { if (g.gold) expect(end[i].x).toBeGreaterThan(s.plot.markX); else expect(end[i].x).toBeLessThan(s.plot.markX); });
  });
  it("never makes a grain jump, forwards or backwards", () => {
    const s = buildScene(values, -900, 1440, 836);
    for (const g of s.grains) for (let p = 0.3; p < 1; p += 0.001) {
      const a = poseAt(s, g, p), b = poseAt(s, g, p + 0.001);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(60);
    }
  });
});
