import { CHAPTER_COUNT, GRID, PULSE, SIDE, STEP_MS, TUNE } from "./constants.js";

const { N, E, S, W } = SIDE;
const links = [[N, S, -1, 0], [E, W, 0, 1], [S, N, 1, 0], [W, E, 0, -1]];

export function rotate(mask) {
  return ((mask << 1) | (mask >> 3)) & 15;
}

export function trace(cells) {
  const path = [];
  const width = GRID.width;
  let index = GRID.start;
  let from = W;
  while (!path.includes(index)) {
    const mask = cells[index];
    if (!(mask & from)) return { path, ready: false, gap: index };
    path.push(index);
    const [out, nextFrom, dy, dx] = links.find(([side]) => (mask & ~from) === side);
    if (index === GRID.end && out === E) return { path, ready: true, gap: null };
    const x = index % width + dx;
    const y = Math.floor(index / width) + dy;
    if (x < 0 || x >= width || y < 0 || y >= width) return { path, ready: false, gap: index };
    index = y * width + x;
    from = nextFrom;
  }
  return { path, ready: false, gap: index };
}

export function newRun() {
  return {
    chapter: 0, beat: 0, tick: 0, inspected: 0, object: -1,
    frequency: 2, phase: 2, lock: 0, tuned: false,
    cells: GRID.cells.slice(), tested: false, routed: false, routedAt: 0,
    pulse: 0, held: null, travel: 0, error: "", ended: false,
  };
}

export function restore(raw) {
  if (raw?.version !== 1 || !raw.run) return null;
  const run = { ...newRun(), ...raw.run };
  if (!Number.isInteger(run.chapter) || run.chapter < 0 || run.chapter >= CHAPTER_COUNT ||
      !Array.isArray(run.cells) || run.cells.length !== GRID.cells.length ||
      run.cells.some(cell => ![3, 5, 6, 9, 10, 12].includes(cell))) return null;
  return { ...run, held: null, travel: 0, lock: 0, error: "" };
}

export function saveRun(run) {
  return { version: 1, run: { ...run, held: null, lock: 0, travel: 0, error: "" } };
}

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function makeSim(initial = newRun()) {
  const state = initial;
  let budget = 0;
  const inbox = [];
  const events = [];
  function emit(type, amount = 0) { events.push({ type, amount, tick: state.tick }); }

  function nextChapter() {
    state.chapter++;
    state.beat = 0;
    state.error = "";
    emit("chapter", state.chapter);
  }

  function signal(kind) {
    const expected = PULSE.pattern[state.pulse];
    if (kind !== expected) {
      state.error = expected === "long"
        ? "That was short. Hold the key until the meter reaches Long."
        : "That was long. Give the key a quick tap.";
      emit("miss");
      return;
    }
    state.error = "";
    state.pulse++;
    state.travel = PULSE.travelTicks;
    emit("pulse", state.pulse);
  }

  /** @param {{type: string, value?: number, source?: string}} action */
  function act({ type, value, source }) {
    if (state.ended) return;
    switch (type) {
      case "intro":
        if (state.chapter === 0 && state.beat < 2) {
          state.beat++;
          emit("paper");
        }
        break;
      case "inspect":
        if (state.chapter === 0 && state.beat === 2 && [0, 1, 2].includes(value)) {
          state.inspected |= 1 << value;
          state.object = value;
          emit("inspect", value);
        }
        break;
      case "frequency":
      case "phase":
        if (state.chapter === 1 && !state.tuned && [1, -1].includes(value)) {
          const old = state[type];
          state[type] = type === "frequency"
            ? clamp(old + value, TUNE.min, TUNE.max)
            : clamp(old + value, TUNE.phaseMin, TUNE.phaseMax);
          if (state[type] !== old) {
            state.lock = 0;
            emit(type, state[type]);
          }
        }
        break;
      case "rotate":
        if (state.chapter === 2 && Number.isInteger(value) && value >= 0 && value < state.cells.length && !state.routed) {
          state.cells[value] = rotate(state.cells[value]);
          state.error = "";
          emit("rotate", value);
        }
        break;
      case "test":
        if (state.chapter === 2 && !state.routed) {
          state.tested = true;
          state.routed = trace(state.cells).ready;
          if (state.routed) state.routedAt = state.tick;
          emit(state.routed ? "routed" : "miss");
          state.error = state.routed ? "" : "The lit trace stops at an open contact. Turn the marked tile to close the gap.";
        }
        break;
      case "hold":
        if (state.chapter === 3 && state.pulse < PULSE.pattern.length && !state.travel && !state.held) {
          state.held = { source, tick: state.tick };
          state.error = "";
          emit("hold");
        }
        break;
      case "release":
      case "cancel":
        if (state.held && (state.held.source === source || source === undefined)) {
          const ticks = state.tick - state.held.tick;
          state.held = null;
          if (type === "release") signal(ticks >= PULSE.threshold ? "long" : "short");
          else emit("cancel");
        }
        break;
      case "next":
        if (state.chapter === 0 && state.inspected === 7) nextChapter();
        else if (state.chapter === 1 && state.tuned) {
          if (state.beat < 2) {
            state.beat++;
            emit("radio", state.beat);
          } else nextChapter();
        } else if (state.chapter === 2 && state.routed) nextChapter();
        else if (state.chapter === 3 && state.pulse === PULSE.pattern.length && !state.travel) {
          state.beat++;
          emit("ending", state.beat);
          if (state.beat === 3) state.ended = true;
        }
        break;
    }
  }

  function step() {
    state.tick++;
    for (const action of inbox.splice(0)) act(action);
    if (state.chapter === 1 && !state.tuned && state.frequency === TUNE.station && state.phase === TUNE.phase) {
      if (++state.lock >= TUNE.lockTicks) {
        state.tuned = true;
        emit("tuned");
      }
    }
    if (state.travel > 0 && --state.travel === 0) emit("arrive", state.pulse);
  }

  return {
    get state() { return state; },
    advance(elapsed, actions = []) {
      budget += Math.min(elapsed, 250);
      inbox.push(...actions);
      while (budget >= STEP_MS - 1e-8) {
        step();
        budget -= STEP_MS;
      }
      return events.splice(0);
    },
  };
}
