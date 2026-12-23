export const STEP_MS = 1000 / 60;
export const CHAPTER_COUNT = 4;
export const TUNE = { min: 0, max: 12, phaseMin: -4, phaseMax: 4, station: 8, phase: -2, lockTicks: 66 };
export const PULSE = { threshold: 40, pattern: ["short", "long", "short"], travelTicks: 100 };
export const SIDE = { N: 1, E: 2, S: 4, W: 8 };
export const GRID = {
  width: 4,
  start: 0,
  end: 15,
  cells: [
    5, 9, 3, 9,
    6, 12, 12, 10,
    3, 9, 9, 6,
    5, 3, 6, 5,
  ],
};
