import { renderMix, makeAudio } from "./audio.js";
import { GRID, PULSE, SIDE, STEP_MS, TUNE } from "./constants.js";
import { makeInput } from "./input.js";
import { drawScope, loadArt, makePainter } from "./paint.js";
import { makeSim, restore, saveRun, trace } from "./sim.js";
import { chapters, crossing, ending, intro, objects, pulseBeats, pulseNames, radioBeats } from "./story.js";

const byId = id => document.getElementById(id);
const layout = byId("layout");
const scene = byId("scene");
const station = byId("station");
const story = byId("story");
const journey = byId("journey");
const help = byId("key-help");
const markers = byId("markers");
const locationLabel = byId("location");
const opening = byId("opening");
const finale = byId("finale");
const start = byId("begin");
const soundButton = byId("sound");
const pause = byId("pause");
const pauseDialog = byId("pause-dialog");
const params = new URLSearchParams(location.search);
const manual = params.get("rig") === "1" && params.get("dev") === "1";
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const SAVE_KEY = "a-light-for-moth.v1";
const SOUND_KEY = "a-light-for-moth.sound";
let mode = "cover";
let previousClock = 0;
let manualClock = 0;
let paint;
let scope;
let saved = readProgress();
let muted = storageGet(SOUND_KEY) === "off";
let sim = makeSim();
let gamepadLamp = false;
const audio = makeAudio(muted);
const events = [];
const svg = {
  cat: '<path d="M4 11 3 4l6 4h6l6-4-1 7v4c0 4-4 6-8 6s-8-2-8-6z"/><path d="M8 14h1m6 0h1m-5 3h2"/>',
  power: '<path d="M12 3v9m-5-7a8 8 0 1 0 10 0"/>',
  note: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h5"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3zM15 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zm12 1 5 5m0-5-5 5"/>',
};

function glyph(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg[name]}</svg>`;
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* The current run remains playable. */ }
}
function readProgress() {
  try { return restore(JSON.parse(storageGet(SAVE_KEY))); } catch { return null; }
}

function updateSoundButton() {
  soundButton.setAttribute("aria-pressed", String(!muted));
  soundButton.innerHTML = `${glyph(muted ? "mute" : "volume")} <span>Sound ${muted ? "off" : "on"}</span>`;
}
function actionButton(label, action = "next", disabled = false) {
  return `<button type="button" class="primary" data-do="${action}" ${disabled ? "disabled" : ""}>${label}<span class="chevron" aria-hidden="true">›</span></button>`;
}
function setStory(speaker, ...lines) {
  const html = `<p class="speaker">${speaker}</p>` + lines.map(line => `<p>${line}</p>`).join("");
  if (story.innerHTML !== html) story.innerHTML = html;
}

function deskPanel(state) {
  if (state.beat < 2) {
    setStory("North Lane · Workroom", intro[state.beat]);
    return `<p class="desc">${state.beat === 0 ? "One last night in the house." : "Something is on the other side of the glass."}</p>` +
      actionButton(state.beat === 0 ? "Listen to the lane" : "Lift the sash", "intro");
  }

  const detail = objects[state.object];
  if (detail) setStory(detail.done, detail.note, detail.follow);
  else setStory("North Lane · Workroom", "The cat steps inside as if he’s been here before. He leaves four wet prints on the wood, then sits facing the dark houses.");
  return '<p class="desc">Find out who’s at the window and what still works.</p><div class="finds">' +
    objects.map((obj, i) => {
      const found = Boolean(state.inspected & (1 << i));
      return `<button type="button" class="find ${state.object === i ? "selected" : ""}" data-do="inspect" data-value="${i}" aria-label="${obj.name}" aria-pressed="${state.object === i}">${glyph(obj.icon)}<span>${found ? obj.done : obj.name}</span><span class="found" aria-hidden="true">${found ? "✓" : i + 1}</span></button>`;
    }).join("") +
    `</div><p class="instruction">${state.inspected === 7 ? "The receiver is ready. Someone is trying to get through." : "Choose an object here or in the illustration."}</p>` +
    actionButton("Use the receiver", "next", state.inspected !== 7);
}

function dialRow(label, id, value) {
  return `<div class="dial"><span class="dial-label">${label}</span>
    <button type="button" class="adjust" data-do="${id}" data-value="-1" aria-label="Lower ${label.toLowerCase()}">−</button>
    <output aria-label="${label}">${value}</output>
    <button type="button" class="adjust" data-do="${id}" data-value="1" aria-label="Raise ${label.toLowerCase()}">+</button>
  </div>`;
}

function radioPanel(state) {
  const centered = state.frequency === TUNE.station;
  const locking = centered && state.phase === TUNE.phase;
  const current = state.tuned ? radioBeats[state.beat] : null;
  const near = state.frequency < TUNE.station ? "Signal higher up the dial" : "Signal lower down the dial";
  const indicator = state.tuned ? "Edda’s signal is clear" : locking ? "Holding the signal…" : centered ? "Band found · Adjust phase" : near;
  setStory(current?.speaker ?? "Workroom · Receiver", current?.body ??
    "The receiver has caught a trace of the voice, but it keeps slipping sideways. Bring the two lines together and let the gain settle.");
  return `<p class="desc">${state.tuned ? "The call comes through on the backup cell." : "Match the green trace to the amber one. Adjust frequency first, then phase."}</p>
    <div class="instrument">
      <div class="scope-frame"><canvas width="352" height="116" id="scope" role="img" aria-label="Frequency and phase traces"></canvas></div>
      <div class="scope-labels"><span>Live trace</span><span>Signal trace</span></div>
    </div>
    <p aria-live="polite" class="signal ${centered ? "good" : ""}">${indicator}</p>` +
    (state.tuned ? actionButton(current.button) : '<div class="dials">' +
      dialRow("Frequency", "frequency", (82.4 + state.frequency * .4).toFixed(1)) +
      dialRow("Phase", "phase", state.phase > 0 ? `+${state.phase}` : state.phase) + "</div>" +
      '<p class="instruction">When both traces overlap, the receiver locks on automatically.</p>');
}

const terminals = [
  [SIDE.N, "north", [24, 0]],
  [SIDE.E, "east", [48, 24]],
  [SIDE.S, "south", [24, 48]],
  [SIDE.W, "west", [0, 24]],
];

function tile(cell, index, state, wiring) {
  const [[, first, a], [, second, b]] = terminals.filter(([bit]) => bit & cell);
  const wire = `M${a.join(" ")} Q24 24 ${b.join(" ")}`;
  const live = wiring.path.includes(index);
  const gap = state.tested && wiring.gap === index && !wiring.ready;
  const label = `Row ${Math.floor(index / GRID.width) + 1}, column ${index % GRID.width + 1}: ${first} to ${second}${live ? ", powered" : ""}${gap ? ", open contact" : ""}`;
  return `<button type="button" class="tile${live ? " live" : ""}${gap ? " gap" : ""}" data-do="rotate" data-value="${index}" aria-label="${label}" ${state.routed ? "disabled" : ""}>
    <svg viewBox="0 0 48 48" aria-hidden="true"><path class="wire" d="${wire}"/><path class="wire-pale" d="${wire}"/><circle cx="24" cy="24" r="3.5"/></svg>
  </button>`;
}

function routePanel(state) {
  const wiring = trace(state.cells);
  setStory(state.routed ? "Edda · Receiver" : "North Lane · Roofline", ...(state.routed
    ? ["“There. I saw the marker blink.” Edda opens her attic window. “Remember the sequence? A quick one at your sill, a long one for the plank, then a quick one here.”"]
    : crossing));
  return '<p class="desc">Rotate the copper tiles to connect In to Out. The green trace shows where current can reach.</p>' +
    `<div class="patch"><span class="terminal input active">In</span>
    <div class="patch-grid" role="group" aria-label="Patch plate">${state.cells.map((cell, i) => tile(cell, i, state, wiring)).join("")}</div>
    <span class="terminal output ${wiring.ready ? "active" : ""}">Out</span></div>` +
    (state.error ? `<p class="alert" role="status">${state.error}</p>` : "") +
    (state.routed ? '<p class="signal good">Roof markers are ready</p>' + actionButton("Take the lamp key") :
      actionButton("Test the circuit", "test"));
}

function pulsePanel(state) {
  const done = state.pulse === PULSE.pattern.length;
  if (done && !state.travel) {
    setStory(state.beat === 1 ? "Edda · Receiver" : "North Lane · Edda’s window", ending[state.beat]);
    return '<p class="signal good">Moth is home</p>' + actionButton(["Listen to the receiver", "Leave the signal card", "Close the story"][state.beat]);
  }
  const traveling = Boolean(state.travel);
  const place = pulseNames[state.pulse];
  const pattern = PULSE.pattern[state.pulse];
  const waiting = "Wait for Moth to reach the next marker.";
  setStory("North Lane · Roofline", traveling ? [
    "Light catches the brass tag. Moth slips over the sill and takes the roof with all four paws.",
    "His tail traces the last of the light across the plank. He stops where the tiles meet the wall.",
    "A hand appears in the attic window. Moth knows it before you do.",
  ][state.pulse - 1] : pulseBeats[state.pulse]);
  return `<p class="desc">${traveling ? waiting : pattern === "long" ? `Hold the lamp key for ${place === "Plank" ? "the plank" : place === "Sill" ? "the sill" : place}. Release once the meter reaches Long.` : `Give the lamp key a quick tap for ${place === "Plank" ? "the plank" : place === "Sill" ? "the sill" : place}.`}</p>
    <div class="rhythm" aria-label="Quick, long, quick">
      ${PULSE.pattern.map((kind, i) => `<div class="note-tile ${i < state.pulse ? "sent" : i === state.pulse ? "active" : ""}" ${i === state.pulse ? 'aria-current="step"' : ""}>
        <span class="rhythm-symbol ${kind}" aria-hidden="true"></span><strong>${kind === "short" ? "Quick" : "Long"}</strong><span>${pulseNames[i]}</span></div>`).join("")}
    </div>
    <div class="striker">
      <button id="lamp" data-do="lamp" type="button" ${state.travel ? "disabled" : ""}>${traveling ? "Moth is crossing" : "Lamp key"}<small>${traveling ? "Watch the roof" : "Tap or hold · Space or X"}</small></button>
      <div class="press-gauge" aria-hidden="true"><span></span></div>
      <div class="gauge-labels" aria-hidden="true"><span>Quick</span><span>Long</span></div>
    </div>` + (state.error ? `<p class="alert" role="status">${state.error}</p>` : "");
}

function updateMarkers(state) {
  const graphic = state.chapter === 0 && state.beat === 2 && mode === "play";
  const html = graphic ? objects.map((obj, i) => {
    const found = state.inspected & (1 << i);
    return `<button class="hotspot${found ? " done" : ""}" type="button" tabindex="-1" style="left:${obj.x}%;top:${obj.y}%" aria-label="${obj.name}" data-do="inspect" data-value="${i}">${found ? "✓" : i + 1}</button>`;
  }).join("") : "";
  if (markers.innerHTML !== html) markers.innerHTML = html;
}

function updateStation(state) {
  const previous = document.activeElement;
  const oldAction = previous?.dataset.do;
  const oldValue = previous?.dataset.value;
  const refocus = station.contains(previous);
  station.dataset.chapter = state.chapter;
  const content = [deskPanel, radioPanel, routePanel, pulsePanel][state.chapter](state);
  station.innerHTML = `<h2 id="station-title">${chapters[state.chapter].name}</h2>${content}`;
  scope = byId("scope");
  if (refocus) {
    const buttons = [...station.querySelectorAll("button:enabled")];
    const target = buttons.find(button => button.dataset.do === oldAction && button.dataset.value === oldValue);
    (target ?? buttons[0])?.focus({ preventScroll: true });
  }
}

function sync() {
  const state = sim.state;
  const playing = mode === "play";
  const home = state.pulse === PULSE.pattern.length && !state.travel;
  const frame = chapters[state.chapter];
  const stamp = home ? "00:22" : frame.time;
  layout.dataset.mode = mode;
  opening.hidden = mode !== "cover";
  finale.hidden = mode !== "end";
  pause.hidden = !playing;
  journey.hidden = !playing;
  help.hidden = !playing;
  locationLabel.hidden = !playing;
  story.hidden = !playing;
  station.hidden = !playing;
  start.disabled = !paint;
  start.innerHTML = saved && !saved.ended
    ? 'Continue story <span class="chevron" aria-hidden="true">›</span>'
    : 'Begin story <span class="chevron" aria-hidden="true">›</span>';
  if (saved && !saved.ended) {
    opening.querySelector("small").textContent = `Saved at chapter ${saved.chapter + 1} · ${chapters[saved.chapter].name}`;
  }
  scene.setAttribute("aria-label", home || mode === "end"
    ? "Edda holds Moth at a warmly lit open window above the lane."
    : [
      "A lamp-lit repair room and a black cat on the desk, with green night clouds beyond the window.",
      "A green-phosphor receiver underneath a brass lamp.",
      "The view from the workroom window onto a dark lane, with a plank across two tiled roofs.",
      "Small rooftop marker lights guide Moth toward Edda’s window.",
    ][state.chapter]);
  if (playing) {
    locationLabel.innerHTML = `<time>${stamp}</time>${home ? "Edda’s window" : frame.place}`;
    journey.innerHTML = chapters.map(({ name }, i) => `<span data-step="${i + 1}" ${i === state.chapter ? 'aria-current="step"' : i < state.chapter ? 'class="past"' : ""}>${name}</span>`).join("");
    help.innerHTML = [
      '<kbd>Tab</kbd> Move between controls &ensp; <kbd>1</kbd>–<kbd>3</kbd> Inspect objects',
      '<kbd>←</kbd> <kbd>→</kbd> Frequency &ensp; <kbd>↑</kbd> <kbd>↓</kbd> Phase',
      '<kbd>Tab</kbd> Reach patch plate &ensp; <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> Move &ensp; <kbd>Enter</kbd> Turn tile',
      '<kbd>Space</kbd> or <kbd>X</kbd> Operate lamp key &ensp; Press or hold',
    ][state.chapter];
    if (state.chapter === 3 && home) help.innerHTML = '<kbd>Tab</kbd> Move between controls &ensp; <kbd>Enter</kbd> Continue';
    updateStation(state);
  }
  updateMarkers(state);
  if (mode === "end") {
    finale.innerHTML = `<div class="opening-inner"><p class="locale">North Lane &ensp;·&ensp; 00:22</p>
      <h1>Safe home.</h1><p class="leak">Three small lights across the dark.</p>
      ${actionButton("Play again", "replay")}</div>`;
  }
}

function persist() {
  saved = saveRun(sim.state).run;
  storageSet(SAVE_KEY, JSON.stringify(saveRun(sim.state)));
}
function begin(replay = false) {
  if (!paint) return;
  sim = makeSim(!replay && saved && !saved.ended ? saved : undefined);
  mode = "play";
  persist();
  sync();
  station.querySelector("button:enabled")?.focus({ preventScroll: true });
}
function openPause() {
  if (mode !== "play" || pauseDialog.open) return;
  input.queue("cancel");
  input.flush();
  pauseDialog.showModal();
}
function closePause() {
  if (pauseDialog.open) pauseDialog.close();
}

function dispatch(actions) {
  if (mode !== "play") return [];
  const batch = sim.advance(currentDelta, actions);
  if (batch.length) {
    for (const event of batch) {
      if (params.has("dev")) events.push(event);
      audio.play(event);
    }
    if (batch.some(event => !["hold", "cancel"].includes(event.type))) {
      persist();
      const before = station.querySelector("#station-title")?.textContent;
      if (sim.state.ended) mode = "end";
      sync();
      const rotation = batch.findLast(event => event.type === "rotate");
      if (rotation && !motionPreference.matches) {
        const wire = station.querySelector(`.tile[data-value="${rotation.amount}"] svg`);
        wire?.animate([{ transform: "rotate(-90deg)" }, { transform: "rotate(0)" }], { duration: 130, easing: "ease-out" });
      }
      if (mode === "end") finale.querySelector("button")?.focus({ preventScroll: true });
      else if (before !== chapters[sim.state.chapter].name) {
        if (sim.state.chapter === 3) byId("lamp")?.focus({ preventScroll: true });
        else station.querySelector("button:enabled")?.focus({ preventScroll: true });
      }
    }
  }
  return batch;
}

function viaPad(action, down) {
  if (!down) {
    if (action === "accept" && gamepadLamp) input.queue("release", undefined, "pad");
    if (action === "accept") gamepadLamp = false;
    return;
  }
  if (action === "pause" || action === "back") {
    if (pauseDialog.open) closePause();
    else if (action === "pause") openPause();
    return;
  }
  const panel = pauseDialog.open ? pauseDialog : mode === "cover" ? opening : mode === "end" ? finale : station;
  const buttons = [...panel.querySelectorAll("button:enabled")];
  const current = buttons.indexOf(document.activeElement);
  if (action === "accept") {
    const target = buttons[current] ?? buttons[0];
    if (target?.id === "lamp") {
      gamepadLamp = true;
      input.queue("hold", undefined, "pad");
    } else target?.click();
    return;
  }
  if (moveTile(document.activeElement, action)) return;
  if (!buttons.length) return;
  const offset = action === "left" || action === "up" ? -1 : 1;
  const index = current < 0 ? 0 : (current + offset + buttons.length) % buttons.length;
  buttons[index].focus();
}
function moveTile(target, direction) {
  if (target?.dataset.do !== "rotate") return false;
  const i = Number(target.dataset.value);
  const col = i % GRID.width;
  const row = Math.floor(i / GRID.width);
  const next = {
    left: col > 0 ? i - 1 : i,
    right: col < GRID.width - 1 ? i + 1 : i,
    up: row > 0 ? i - GRID.width : i,
    down: row < GRID.width - 1 ? i + GRID.width : i,
  }[direction];
  if (next === undefined) return false;
  if (next !== i) station.querySelector(`[data-do="rotate"][data-value="${next}"]`)?.focus();
  else if (direction === "down" && row === GRID.width - 1) station.querySelector('[data-do="test"]')?.focus();
  return true;
}

const input = makeInput(dispatch, viaPad);
let currentDelta = 0;

document.addEventListener("click", event => {
  const element = event.target.closest?.("[data-do]");
  if (!element || element.disabled || element.dataset.do === "lamp") return;
  if (element.dataset.do === "replay") begin(true);
  else input.queue(element.dataset.do, Number(element.dataset.value));
});
document.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || event.target.closest?.("#lamp")?.disabled !== false) return;
  const target = byId("lamp");
  target.setPointerCapture(event.pointerId);
  input.queue("hold", undefined, `pointer${event.pointerId}`);
});
document.addEventListener("pointerup", event => {
  if (event.target.closest?.("#lamp")) input.queue("release", undefined, `pointer${event.pointerId}`);
});
for (const type of ["pointercancel", "lostpointercapture"]) {
  document.addEventListener(type, event => {
    if (event.target.closest?.("#lamp")) input.queue("cancel", undefined, `pointer${event.pointerId}`);
  });
}

function lampKey(event) {
  return event.code === "KeyX" || ((event.code === "Space" || event.code === "Enter") && event.target.id === "lamp") ||
    (event.code === "Space" && !event.target.closest?.("button"));
}
document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === "KeyM" && !event.repeat) {
    event.preventDefault();
    soundButton.click();
  }
  if (event.code === "Escape" && mode === "play" && !pauseDialog.open) {
    event.preventDefault();
    openPause();
    return;
  }
  if (mode !== "play" || pauseDialog.open) return;
  const state = sim.state;
  const key = event.code;
  if (state.chapter === 3 && state.pulse < PULSE.pattern.length && lampKey(event)) {
    event.preventDefault();
    if (!event.repeat) input.queue("hold", undefined, key);
  } else if (state.chapter === 0 && state.beat === 2 && ["Digit1", "Digit2", "Digit3"].includes(key)) {
    event.preventDefault();
    if (!event.repeat) input.queue("inspect", Number(key.at(-1)) - 1);
  } else if (state.chapter === 1 && !state.tuned && key.startsWith("Arrow")) {
    event.preventDefault();
    input.queue(["ArrowLeft", "ArrowRight"].includes(key) ? "frequency" : "phase", ["ArrowRight", "ArrowUp"].includes(key) ? 1 : -1);
  } else if (state.chapter === 2 && key.startsWith("Arrow") && moveTile(event.target, key.slice(5).toLowerCase())) {
    event.preventDefault();
  }
});
document.addEventListener("keyup", event => {
  if (event.code === "KeyX" || event.code === "Space" || event.code === "Enter") {
    if (mode === "play" && !pauseDialog.open && sim.state.chapter === 3 && sim.state.pulse < PULSE.pattern.length && lampKey(event)) event.preventDefault();
    input.queue("release", undefined, event.code);
  }
});
window.addEventListener("blur", () => input.queue("cancel"));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) input.queue("cancel");
});
document.addEventListener("keydown", () => audio.unlock(), { capture: true });
document.addEventListener("pointerdown", () => audio.unlock(), { capture: true });
start.addEventListener("click", () => begin());
soundButton.addEventListener("click", () => {
  muted = !muted;
  audio.mute(muted);
  storageSet(SOUND_KEY, muted ? "off" : "on");
  updateSoundButton();
});
pause.addEventListener("click", openPause);
byId("resume").addEventListener("click", closePause);
byId("restart").addEventListener("click", () => {
  closePause();
  begin(true);
});

function draw(clock) {
  const state = sim.state;
  paint(state, clock, !motionPreference.matches && !pauseDialog.open, mode === "cover");
  if (scope) drawScope(scope, state, motionPreference.matches ? 0 : clock / 1000);
  const lamp = byId("lamp");
  if (lamp) {
    const held = state.held;
    const charge = held ? state.tick - held.tick : 0;
    const power = Math.min(100, charge / PULSE.threshold * 70);
    lamp.classList.toggle("held", Boolean(held));
    lamp.parentElement.style.setProperty("--power", `${power}%`);
    const hint = lamp.querySelector("small");
    const text = state.travel ? "Watch the roof" : !held ? "Tap or hold · Space or X" : charge >= PULSE.threshold ? "Long flash ready · Release" : "Holding the key";
    if (hint.textContent !== text) hint.textContent = text;
    const alert = station.querySelector(".alert");
    if (alert) alert.hidden = Boolean(held);
  }
}

function frame(clock) {
  input.pollGamepad();
  currentDelta = manual || pauseDialog.open || document.hidden ? 0 : Math.min(clock - previousClock, 100);
  previousClock = clock;
  input.flush();
  draw(manual ? manualClock : clock);
  audio.pump(mode === "play" || mode === "end" ? sim.state.chapter : -1);
  requestAnimationFrame(frame);
}

updateSoundButton();
try {
  paint = makePainter(scene, await loadArt());
  sync();
  draw(0);
  if (params.get("dev") === "1") window.__moth = {
    state: () => ({ mode, audio: audio.status, muted, ...structuredClone(sim.state) }),
    events: () => events.slice(),
    cues: () => audio.cues,
    async audioMix(seconds, stems) { return Array.from(await renderMix(audio.cues, seconds, stems)); },
    step(ticks) {
      if (!manual) throw new Error("Playtest clock is not active");
      for (let i = 0; i < ticks; i++) {
        input.pollGamepad();
        currentDelta = pauseDialog.open ? 0 : STEP_MS;
        input.flush();
        manualClock += STEP_MS;
      }
      currentDelta = 0;
      draw(manualClock);
    },
  };
  requestAnimationFrame(frame);
} catch (error) {
  byId("load-error").hidden = false;
  byId("load-error").textContent = "The illustrations could not load. Check that the game’s assets folder is present, then reload.";
  console.error(error);
}
