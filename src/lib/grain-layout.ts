/** Where the middle of a grain sits in its picture, and how high it lies on the ground, in grain lengths. The rest of the cell is shadow. */
export const CELL = { x: 0.62, y: 0.39, sit: 0.23 };
const RISE = 0.42;

/** Place grains in columns so that no column straddles the line. */
export function layGrains(values: number[], mark: number, cols: number, floor?: number) {
  const top = values[Math.floor(values.length * 0.92)] ?? mark;
  let lo = Math.min(floor ?? values[0], mark, values[0]);
  const hi = Math.max(top, mark + (mark - lo) * 0.25, lo + Math.abs(lo) * 0.01 + 1e-9);
  const w = (hi - lo) / (cols - 1);
  lo = mark - Math.ceil((mark - lo) / w - 1e-9) * w;
  const stacks: number[] = Array(cols).fill(0);
  const spots = values.map((v) => {
    const col = Math.max(0, Math.min(cols - 1, Math.floor((v - lo) / w + 1e-9)));
    return { col, row: stacks[col]++, v };
  });
  return { spots, stacks, lo, w, markCol: Math.round((mark - lo) / w) };
}

/** Biggest grains that still stack inside the plot. More room means a fuller-looking heap. */
export function fitGrains(values: number[], mark: number, floor: number | undefined, width: number, height: number, mini?: boolean) {
  const sizes = mini ? [26, 22, 19, 16, 13, 11] : [104, 92, 82, 72, 64, 56, 49, 43, 38, 33, 29, 25, 22, 19, 16];
  const fit = (size: number) => {
    const pitch = size * 0.98;
    const cols = Math.max(9, Math.floor(width / pitch));
    const laid = layGrains(values, mark, cols, floor);
    return { laid, size, pitch, cols, tall: Math.max(...laid.stacks) };
  };
  let best = fit(sizes[0]);
  for (const size of sizes) {
    best = fit(size);
    if (best.cols >= (mini ? 12 : 13) && best.cols * best.pitch <= width && best.tall * RISE * size <= height - size * 0.3) break;
  }
  return { ...best, rise: Math.min(RISE * best.size, (height - best.size * 0.4) / best.tall) };
}
