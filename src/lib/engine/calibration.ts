/**
 * How often the rule is right, from 5,000 simulated campaigns per row. Checked every day for 28 days,
 * budget of ten target costs. tests/unit/calibration.test.ts fails if these stop being true.
 */
export const CALIBRATION = [
  { truth: 0.5, scale: 94, stop: 1, spent: 4.1 },
  { truth: 0.7, scale: 62, stop: 8, spent: 6.2 },
  { truth: 1, scale: 21, stop: 30, spent: 7.3 },
  { truth: 1.4, scale: 5, stop: 60, spent: 6.6 },
  { truth: 2, scale: 1, stop: 85, spent: 5.3 },
];
