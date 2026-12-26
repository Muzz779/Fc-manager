"use client";
import { useEffect, useMemo, useRef } from "react";
import { ButtonLink } from "@/components/ui";
import { money } from "@/lib/format";
import { buildScene, clamp, isTall, mix, poseAt, smooth, span, type Box, type Scene } from "./film-scene";

type Pic = HTMLImageElement | HTMLCanvasElement | ImageBitmap;
/** The close-ups were lit once with their shadows apart, so a grain can lift off its own shadow. */
const HEROES = [{ g: 1 }, { g: 2 }, { g: 3 }, { g: 6 }, { g: 7 }, { g: 4 }];
const HEROES_TALL = [{ g: 1 }, { g: 2 }, { g: 6 }, { g: 4 }];
const HERO = { w: 1.62, x: 0.5 - 0.12 / 1.62, y: 0.5 - 0.12 / 1.62 };
const SCATTER = { w: 1.7, x: 0.5 - 0.12 / 1.7, y: 0.5 - 0.12 / 1.7 };
const TUMBLE = 1.16;

/** A picture and its halved copies, so a close-up stays crisp when the camera pulls back. Read from the raw file, the browser unpacks it away from the main thread. */
async function ladder(src: string, steps: number): Promise<Pic[]> {
  const got = await fetch(src);
  if (!got.ok) throw new Error(`${src} did not load`);
  const file = await got.blob();
  try {
    const full = await createImageBitmap(file);
    const half = (k: number) => createImageBitmap(file, { resizeWidth: Math.ceil(full.width / 2 ** k), resizeHeight: Math.ceil(full.height / 2 ** k), resizeQuality: "high" });
    return [full, ...await Promise.all(Array.from({ length: steps }, (_, k) => half(k + 1)))];
  } catch {
    // Older browsers cannot resize that way. One size, drawn smaller, is softer but right.
    const url = URL.createObjectURL(file), img = new Image();
    img.src = url;
    try { await img.decode(); } finally { URL.revokeObjectURL(url); }
    return [img];
  }
}
const rung = (l: Pic[], px: number) => { let k = 0; while (k < l.length - 1 && l[k + 1].width >= px) k++; return l[k]; };

/** A soft shadow for things in the air. */
function blot() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0, "rgba(29,4,22,.62)"); g.addColorStop(0.45, "rgba(29,4,22,.42)"); g.addColorStop(1, "rgba(29,4,22,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return c;
}

interface Art { /** By the number of the picture, as a tall stage uses fewer of them. */ hero: ({ g: Pic[]; s: Pic[] } | undefined)[]; scatter?: Pic[]; rest?: Pic[]; tumble: { gold: Pic[][]; chaff: Pic[][] }; blot: HTMLCanvasElement }

export function Film({ values, spend, what }: { values: number[]; spend: number; what: string }) {
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const wins = useMemo(() => values.filter((v) => v > 0).length, [values]);

  useEffect(() => {
    const box = stage.current!, cv = canvas.current!, ctx = cv.getContext("2d")!;
    const el = Object.fromEntries([...box.querySelectorAll<HTMLElement>("[data-w]")].map((n) => [n.dataset.w!, n]));
    const still = matchMedia("(prefers-reduced-motion: reduce), (max-height: 33.99rem)");
    const art: Art = { hero: [], tumble: { gold: [], chaff: [] }, blot: blot() };
    let W = 0, H = 0, dpr = 1, scene: Scene | null = null, shown = -1, raf = 0, near = true, born = 0, dead = false, opened = false;
    const pointer = { x: -1e4, y: -1e4 }, raised = [0, 0, 0, 0, 0, 0];

    const get = (name: string, steps: number) => ladder(`/grain/${name}.webp`, steps);
    const asked = new Set<number>();
    /** The close-ups this shape of stage uses. Turning a tablet asks for the ones it did not need before. */
    const loadHeroes = () => {
      const small = W * dpr < 1500 ? "-s" : "";
      return Promise.allSettled((isTall(W, H) ? HEROES_TALL : HEROES).filter(({ g }) => !asked.has(g)).map(async ({ g }) => {
        asked.add(g);
        try {
          const [body, shade] = await Promise.all([get(`hero-${g}${small}`, 4), get(`hero-${g}-shade`, 3)]);
          art.hero[g] = { g: body, s: shade };
        } catch (e) { asked.delete(g); throw e; }
      }));
    };
    let rest = false;
    /** Everything after the opening shot. A still page never needs it, until the window grows or motion is allowed again. */
    const loadRest = () => {
      if (rest || still.matches || dead) return;
      rest = true;
      const put = (name: string, steps: number, use: (l: Pic[]) => void) => void get(name, steps).then((l) => { use(l); ask(); }, () => {});
      put("scatter", 2, (l) => { art.scatter = l; });
      put("rest", 2, (l) => { art.rest = l; });
      for (const n of [2, 5]) put(`tumble-wheat-${n}`, 1, (l) => art.tumble.gold.push(l));
      for (const n of [2, 4]) put(`tumble-husk-${n}`, 1, (l) => art.tumble.chaff.push(l));
    };

    const target = () => {
      if (still.matches) return 0;
      const r = root.current!.getBoundingClientRect();
      return clamp(-(r.top - box.getBoundingClientRect().top) / Math.max(1, r.height - H));
    };
    const pic = (img: Pic, sx: number, sy: number, s: number, w: number) => ctx.drawImage(img, sx, sy, s, s, -w / 2, -w / 2, w, w);

    function draw(p: number, now: number) {
      if (!scene) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingQuality = "high";
      const set = isTall(W, H) ? HEROES_TALL : HEROES;
      const all = scene.grains.map((g) => ({ g, a: poseAt(scene!, g, p) }));
      const falling = (k: number) => (still.matches || born === 0 ? 0 : 1 - span(now, born + k * 85, born + k * 85 + 760));
      const off = (x: number, y: number, r: number) => x < -r || y < -r || x > W + r || y > H + r;

      // Shadows of the close-ups and of anything flying go down first, under everything.
      for (const { g, a } of all) {
        const near = g.hero >= 0 && a.stage === 0 && a.air === 0;
        if (near) {
          const h = art.hero[set[g.hero]?.g], drop = falling(g.hero), lift = raised[g.hero] * 0.07 + drop * drop * 1.1;
          if (!h || off(a.x, a.y, a.size * 1.6)) continue;
          const w = a.size * HERO.w, img = rung(h.s, w * dpr * 0.5);
          ctx.globalAlpha = 1 - Math.min(0.85, lift);
          ctx.drawImage(img, a.x - w * HERO.x + lift * a.size * 0.5, a.y - w * HERO.y + lift * a.size * 0.62, w * (1 + lift * 0.12), w * (1 + lift * 0.12));
        } else if (a.air > 0) {
          const in_ = Math.min(1, a.t / 0.1, (1 - a.t) / 0.1), w = a.size * (1.15 + a.air * 0.75);
          ctx.globalAlpha = in_ * (g.gold ? 1 : 0.72) * (1 - Math.min(0.72, a.air * 0.5));
          ctx.drawImage(art.blot, a.x + a.size * (0.1 + a.air * 0.62) - w / 2, a.y + a.size * (0.12 + a.air * 0.78) - w * 0.32, w, w * 0.64);
        }
      }
      ctx.globalAlpha = 1;

      // Light comes from the upper left: whatever lies higher up throws its shadow on the rest.
      all.sort((m, n) => (m.a.air > 0 ? 1 : 0) - (n.a.air > 0 ? 1 : 0) || (m.a.stage === 2 && n.a.stage === 2 ? m.g.row - n.g.row || n.g.col - m.g.col : n.a.y - m.a.y));
      for (const { g, a } of all) {
        if (off(a.x, a.y, a.size * 1.2)) continue;
        const edge = a.air > 0 ? Math.min(1, a.t / 0.025, (1 - a.t) / 0.025) : 0;
        const heading = ((g.look % (g.gold ? 12 : 8)) / (g.gold ? 12 : 8)) * Math.PI * 2;
        const lying = (stage: 0 | 1 | 2, alpha: number) => {
          if (alpha <= 0) return;
          ctx.globalAlpha = alpha;
          if (stage === 0 && g.hero >= 0) {
            const h = art.hero[set[g.hero]?.g]; if (!h) return;
            const drop = falling(g.hero), up = raised[g.hero] * 0.07 + drop * drop * 1.1, w = a.size * HERO.w * (1 + up * 0.35), k = set[g.hero];
            if (!k || drop === 1) return;
            ctx.globalAlpha = alpha * clamp((1 - drop) * 5);
            ctx.drawImage(rung(h.g, w * dpr), a.x - w * HERO.x - up * a.size * 0.12, a.y - w * HERO.y - up * a.size * 0.2, w, w);
          } else if (stage < 2 && art.scatter) {
            const n = (g.gold ? (g.look + stage * 5) % 12 : 12 + ((g.look + stage * 3) % 8)), w = a.size * SCATTER.w, img = rung(art.scatter, w * dpr * 5), c = img.width / 5;
            ctx.drawImage(img, (n % 5) * c, Math.floor(n / 5) * c, c, c, a.x - w * SCATTER.x, a.y - w * SCATTER.y, w, w);
          } else if (stage === 2 && art.rest) {
            const n = (g.gold ? 0 : 12) + ((g.look * 7) % 12), w = a.size * 1.5, h = a.size, img = rung(art.rest, w * dpr * 6), cw = img.width / 6, ch = img.height / 4;
            ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(((((g.look * 37) % 11) - 5) * Math.PI) / 180);
            ctx.drawImage(img, (n % 6) * cw, Math.floor(n / 6) * ch, cw, ch, -w * 0.5, -h * 0.5, w, h);
            ctx.restore();
          }
        };
        if (a.air === 0) { lying(a.stage, 1); continue; }
        if (edge < 1) lying(a.t < 0.5 ? a.stage : ((a.stage + 1) as 1 | 2), 1 - edge);
        const rolls = g.gold ? art.tumble.gold : art.tumble.chaff, roll = rolls[g.look % (rolls.length || 1)];
        if (!roll) { lying(a.stage, 1); continue; }
        const f = Math.floor((((a.turn * 24) % 24) + 24) % 24), up = a.size * TUMBLE * (1 + a.air * 0.32), img = rung(roll, up * dpr * 6), c = img.width / 6;
        ctx.save(); ctx.globalAlpha = edge; ctx.translate(a.x - a.air * a.size * 0.1, a.y - a.air * a.size * 0.18); ctx.rotate(a.stage === 0 ? heading + a.t * 1.2 : (1 - a.t) * (heading + 1.2));
        pic(img, (f % 6) * c, Math.floor(f / 6) * c, c, up);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    /** Words are part of the same shot, so they read the same clock. */
    function words(p: number) {
      if (!scene) return;
      const e = el, z = Math.exp(-Math.log(scene.zoom) * smooth(span(p, 0.03, 0.27)));
      const put = (k: string, o: number, t = "") => { const n = e[k]; if (n) { n.style.opacity = String(o); n.style.transform = t; n.style.visibility = o <= 0.001 ? "hidden" : "visible"; } };
      e.title.style.transformOrigin = `${scene.focus.x}px ${scene.focus.y}px`;
      put("title", 1 - span(p, 0.07, 0.12), `scale(${z.toFixed(4)})`);
      put("lead", 1 - span(p, 0.015, 0.06), `translateY(${(-span(p, 0, 0.08) * 60).toFixed(1)}px)`);
      const inOut = (a: number, b: number, c: number, d: number) => Math.min(smooth(span(p, a, b)), 1 - smooth(span(p, c, d)));
      const rise = (a: number, b: number) => `translateY(${((1 - smooth(span(p, a, b))) * 44).toFixed(1)}px)`;
      put("fifty", inOut(0.2, 0.27, 0.4, 0.45), rise(0.2, 0.28));
      put("lose", inOut(0.5, 0.56, 0.68, 0.72), rise(0.5, 0.57)); put("make", inOut(0.53, 0.59, 0.68, 0.72), rise(0.53, 0.6));
      put("last", smooth(span(p, 0.78, 0.85)), rise(0.78, 0.86));
      const line = e.line!, k = smooth(span(p, 0.7, 0.8)), g = smooth(span(p, 0.46, 0.55)), top = mix(H * 0.35, scene.plot.top, k), end = mix(H, scene.plot.base, k);
      line.style.transform = `translate(${mix(scene.splitX, scene.plot.markX, k).toFixed(1)}px, ${top.toFixed(1)}px) scaleY(${((g * (end - top)) / 100).toFixed(4)})`;
      line.style.opacity = g > 0 ? "1" : "0";
      const axis = e.axis!, q = smooth(span(p, 0.7, 0.79));
      axis.style.transform = `translate(${scene.plot.left}px, ${scene.plot.base}px)`; axis.style.width = `${scene.plot.width}px`; axis.style.opacity = String(q); axis.style.clipPath = `inset(-10px ${((1 - q) * 100).toFixed(1)}% -60px 0)`;
      const label = e.even!; label.style.transform = `translate(${scene.plot.markX + 12}px, ${scene.plot.top - 4}px)`; label.style.opacity = String(smooth(span(p, 0.84, 0.9)));
      e.lo!.textContent = money(Math.max(scene.plot.lo, -spend), "USD"); e.hi!.textContent = `${money(scene.plot.hi, "USD")} or more`;
    }

    function frame(now: number) {
      raf = 0;
      const to = target();
      // A light hand on the scroll, so a mouse wheel does not make it jump.
      const p = shown < 0 || still.matches ? to : Math.abs(to - shown) < 0.0004 ? to : shown + (to - shown) * 0.2;
      let moving = p !== to || (born > 0 && now < born + 1400);
      if (scene && p < 0.05) scene.grains.forEach((g) => {
        if (g.hero < 0) return;
        const a = poseAt(scene!, g, p), want = Math.hypot(pointer.x - a.x, (pointer.y - a.y) * 1.5) < a.size * 0.5 ? 1 : 0, d = want - raised[g.hero];
        if (Math.abs(d) > 0.004) { raised[g.hero] += d * 0.14; moving = true; } else raised[g.hero] = want;
      });
      shown = p;
      draw(p, now); words(p);
      if (moving && near) ask();
    }
    const ask = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };

    /** Each line of the headline and of the text under it, so no grain is put on top of them. */
    function lines() {
      const at = box.getBoundingClientRect(), out: Box[] = [];
      for (const n of [el.title, ...el.lead.children] as HTMLElement[]) {
        const range = document.createRange(); range.selectNodeContents(n);
        for (const q of range.getClientRects()) if (q.width > 1 && q.height > 1) { const trim = n === el.title ? q.height * 0.12 : 0; out.push({ x: q.left - at.left, y: q.top - at.top + trim, w: q.width, h: q.height - trim * 2 }); }
      }
      return out;
    }

    function measure(again = false) {
      const r = box.getBoundingClientRect();
      if (!again && r.width === W && Math.abs(r.height - H) < 2) return;
      // A phone hides its address bar while you scroll. That is not a new stage.
      if (W && r.width === W && Math.abs(r.height - H) < 120 && W < 760) return;
      W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      el.title.style.transform = el.lead.style.transform = "none";
      scene = buildScene(values, -spend, W, H, lines());
      shown = -1;
      if (opened) void loadHeroes().then(ask);
      ask();
    }
    measure();
    words(target());
    void document.fonts.ready.then(() => { if (!dead) measure(true); });

    // Only the opening shot is needed first. The rest arrives behind it.
    const opening = loadHeroes();
    opened = true;
    // One picture that fails to arrive leaves a gap, and never stops the rest.
    void opening.then(() => {
      if (!still.matches && target() < 0.03) born = performance.now();
      ask();
      loadRest();
    });
    const eased = () => { loadRest(); ask(); };

    const seen = new IntersectionObserver(([x]) => { near = x.isIntersecting; if (near) ask(); }, { rootMargin: "20%" });
    seen.observe(root.current!);
    const sized = new ResizeObserver(() => measure()); sized.observe(box);
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const r = box.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; if (shown < 0.05) ask(); };
    addEventListener("scroll", ask, { passive: true }); box.addEventListener("pointermove", move); still.addEventListener("change", eased);
    return () => { dead = true; cancelAnimationFrame(raf); seen.disconnect(); sized.disconnect(); removeEventListener("scroll", ask); box.removeEventListener("pointermove", move); still.removeEventListener("change", eased); };
  }, [values, spend]);

  const hidden = { opacity: 0, visibility: "hidden" as const };
  return (
    <section ref={root} className="film field-go relative [grid-column:full]">
      <div ref={stage} className="film-stage sticky top-16 overflow-hidden">
        <h1 data-w="title" className="film-title type-hero absolute inset-x-5 top-[5vh] lg:inset-x-10 lg:top-[6vh]">See how your marketing could turn out before you pay for it</h1>
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0" />
        <div data-w="lead" className="film-lead absolute bottom-7 left-5 right-5 max-w-[25rem] lg:bottom-10 lg:left-10">
          <p className="text-[1.1rem] sm:text-[1.25rem]">Fifty equally likely results for your next ad. Gold makes money. Husks lose it.</p>
          <div className="mt-5 flex flex-wrap gap-3"><ButtonLink href="/app/setup">Use my numbers</ButtonLink><ButtonLink href="/examples" look="plain" className="bg-page max-xs:hidden">See an example</ButtonLink></div>
        </div>
        <p data-w="fifty" style={hidden} className="film-only type-poster absolute left-5 top-[6vh] max-w-[17ch] lg:left-10">50 futures, each as likely as the next</p>
        <span data-w="line" aria-hidden style={{ opacity: 0 }} className="film-only absolute left-0 top-0 h-[100px] w-[3px] origin-top bg-ink" />
        <p data-w="lose" style={hidden} className="film-only type-poster absolute left-5 top-[6vh] w-[36vw] lg:left-10">{values.length - wins} lose money</p>
        <p data-w="make" style={hidden} className="film-only type-poster absolute left-[46vw] top-[6vh] w-[50vw] lg:left-[43vw]">{wins} make money</p>
        <div data-w="last" style={hidden} className="film-only absolute left-5 right-5 top-[6vh] lg:left-10">
          <p className="type-poster max-w-[17ch]">That is a forecast</p>
          <p className="mt-4 max-w-[36rem] text-[1.05rem] sm:text-[1.25rem]">{what} It is a spread, because nobody can promise you one number.</p>
        </div>
        <div data-w="axis" aria-hidden style={{ opacity: 0 }} className="film-only absolute left-0 top-0 flex justify-between border-t-[3px] border-ink pt-2 font-[650]"><span data-w="lo" /><span data-w="hi" /></div>
        <span data-w="even" aria-hidden style={{ opacity: 0 }} className="film-only absolute left-0 top-0 font-[750]">Break even</span>
      </div>
    </section>
  );
}
