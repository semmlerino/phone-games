const NOTES = [130.81, 164.81, 196, 246.94, 293.66, 329.63];
const AIR_SECONDS = 13;
const BAR_SECONDS = 5.8;
const ROOM_GAIN = .24;
const OUTSIDE_GAIN = .36;

function noiseBuffer(context, seconds, seed = 103) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * seconds), context.sampleRate);
  const channel = buffer.getChannelData(0);
  let slow = 0;
  for (let i = 0; i < channel.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    slow = slow * .965 + white * .035;
    channel[i] = slow * 2.7 + white * .19;
  }
  return buffer;
}

function tone(context, out, time, frequency, duration, level, shape = "sine", start = frequency) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = shape;
  oscillator.frequency.setValueAtTime(start, time);
  oscillator.frequency.exponentialRampToValueAtTime(frequency, time + Math.min(.16, duration / 2));
  envelope.gain.setValueAtTime(.0001, time);
  envelope.gain.exponentialRampToValueAtTime(level, time + Math.min(.028, duration / 4));
  envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
  oscillator.connect(envelope).connect(out);
  oscillator.start(time);
  oscillator.stop(time + duration + .02);
}

function texture(context, out, noise, time, duration, level, frequency) {
  const sample = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  sample.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = .62;
  envelope.gain.setValueAtTime(.0001, time);
  envelope.gain.exponentialRampToValueAtTime(level, time + Math.min(.14, duration / 3));
  envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
  sample.connect(filter).connect(envelope).connect(out);
  sample.start(time);
  sample.stop(time + duration + .01);
}

function chord(context, out, at, notes, level) {
  notes.forEach((note, i) => {
    tone(context, out, at + i * .18, NOTES[note], 2.7 + i * .48, level / (1 + i * .16), "sine");
    tone(context, out, at + i * .18, NOTES[note] * 2.003, 1.4, level * .24);
  });
}

function nocturne(context, out, at, notes) {
  chord(context, out, at, notes, .059);
  notes.slice(0, 2).forEach((note, i) => {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.frequency.value = NOTES[note] / (i === 0 ? 2 : 1);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(.025 - i * .011, at + .65);
    envelope.gain.setValueAtTime(.025 - i * .011, at + BAR_SECONDS - .6);
    envelope.gain.linearRampToValueAtTime(0, at + BAR_SECONDS + .5);
    oscillator.connect(envelope).connect(out);
    oscillator.start(at);
    oscillator.stop(at + BAR_SECONDS + .52);
  });
}

function sound(context, out, noise, at, name, amount) {
  switch (name) {
    case "frequency":
    case "phase":
      texture(context, out, noise, at, .24, .2, 800 + amount * 115);
      tone(context, out, at, 145 + (amount + 4) * 29, .115, .055, "triangle");
      break;
    case "paper":
      texture(context, out, noise, at, .38, .22, 490);
      texture(context, out, noise, at + .09, .2, .08, 1800);
      break;
    case "rotate":
      texture(context, out, noise, at, .13, .25, 630);
      tone(context, out, at, 180 + amount * 9, .105, .065, "triangle", 280);
      break;
    case "miss":
      tone(context, out, at, 130, .18, .12, "triangle", 190);
      texture(context, out, noise, at, .25, .19, 570);
      break;
    case "cat":
      tone(context, out, at, 370, .19, .062, "triangle", 490);
      tone(context, out, at + .045, 290, .22, .055, "triangle", 420);
      tone(context, out, at + .25, 1100, .35, .035);
      break;
    case "power":
      texture(context, out, noise, at, .82, .24, 270);
      tone(context, out, at, 65.4, 1.8, .12, "triangle", 24);
      tone(context, out, at + .18, 261.6, .65, .07);
      break;
    case "radio":
    case "tuned":
      texture(context, out, noise, at, .7, .28, 1650);
      for (let i = 0; i < 5; i++) {
        tone(context, out, at + .125 * i, 510 + ((amount + i * 11) % 5) * 82, .11, .055, "triangle");
      }
      if (name === "tuned") chord(context, out, at + .2, [0, 2, 4], .07);
      break;
    case "hold":
      tone(context, out, at, 164, .09, .06, "triangle", 210);
      break;
    case "pulse":
      tone(context, out, at, NOTES[amount + 1] * 2, .88, .11, "sine");
      texture(context, out, noise, at + .24, .31, .13, 470 + amount * 120);
      texture(context, out, noise, at + .6, .19, .09, 720);
      break;
    case "arrive":
      if (amount === 3) chord(context, out, at, [0, 1, 2, 5], .075);
      else {
        texture(context, out, noise, at, .21, .16, 330 + amount * 100);
        tone(context, out, at + .07, 1180 - amount * 122, .27, .037);
      }
      break;
    case "chapter":
    case "routed":
    case "ending":
      chord(context, out, at, name === "ending" ? [0, 1, 2, 5] : [0, 2, 3], .095);
      if (name === "routed") tone(context, out, at, 72, .54, .085, "triangle", 30);
      break;
  }
}

function makeMix(context) {
  const master = context.createGain();
  master.gain.value = .68;
  master.connect(context.destination);
  const noise = noiseBuffer(context, AIR_SECONDS);
  const wind = context.createBufferSource();
  const windFilter = context.createBiquadFilter();
  const windLevel = context.createGain();
  const score = context.createGain();
  const effects = context.createGain();
  wind.buffer = noise;
  wind.loop = true;
  windFilter.type = "lowpass";
  windFilter.frequency.value = 620;
  windLevel.gain.value = ROOM_GAIN;
  wind.connect(windFilter).connect(windLevel).connect(master);
  score.connect(master);
  effects.connect(master);
  wind.start();
  return { master, noise, windFilter, windLevel, score, effects };
}

const PROGRESSION = [[0, 2, 3], [1, 2, 4], [0, 3, 5], [0, 1, 2]];
const INSPECT_SOUNDS = ["cat", "power", "paper"];

function sceneMix(mix, scene, time) {
  const outside = scene === 2 || scene === 3;
  mix.windFilter.frequency.setTargetAtTime(outside ? 1150 : 530, time, .65);
  mix.windLevel.gain.setTargetAtTime(outside ? OUTSIDE_GAIN : ROOM_GAIN, time, .6);
}

export function makeAudio(muted) {
  let context;
  let mix;
  let nextNote = 0;
  let measure = 0;
  let lastScene = -1;
  const recorded = [];
  return {
    get status() { return context?.state ?? "idle"; },
    get cues() { return recorded.slice(); },
    unlock() {
      if (!context) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        mix = makeMix(context);
        mix.master.gain.value = muted ? 0 : .68;
        nextNote = context.currentTime + .3;
      }
      if (context.state === "suspended") context.resume().catch(() => {});
    },
    mute(value) {
      muted = value;
      if (context) mix.master.gain.setTargetAtTime(value ? 0 : .68, context.currentTime, .055);
    },
    pump(scene) {
      if (context?.state !== "running") return;
      const now = context.currentTime;
      if (scene !== lastScene) {
        sceneMix(mix, scene, now);
        lastScene = scene;
      }
      if (nextNote < now + .09) {
        const at = Math.max(now, nextNote);
        nocturne(context, mix.score, at, PROGRESSION[measure++ % PROGRESSION.length]);
        nextNote = at + BAR_SECONDS;
      }
    },
    play(event) {
      if (context?.state !== "running" || event.type === "cancel") return;
      const name = event.type === "inspect" ? INSPECT_SOUNDS[event.amount] : event.type;
      sound(context, mix.effects, mix.noise, context.currentTime + .012, name, event.amount);
      recorded.push({ name, amount: event.amount, time: context.currentTime + .012 });
    },
  };
}

export async function renderMix(cues, seconds, stems = "all") {
  const context = new OfflineAudioContext(1, Math.ceil(seconds * 24000), 24000);
  const mix = makeMix(context);
  if (stems === "score") mix.windLevel.gain.value = 0;
  if (stems === "air") mix.score.gain.value = 0;
  for (let at = .3, i = 0; at < seconds; at += BAR_SECONDS, i++) {
    nocturne(context, mix.score, at, PROGRESSION[i % PROGRESSION.length]);
  }
  for (const cue of cues) {
    if (cue.time >= seconds) continue;
    if (stems !== "score" && cue.name === "chapter") sceneMix(mix, cue.amount, cue.time);
    if (stems === "all") sound(context, mix.effects, mix.noise, cue.time, cue.name, cue.amount);
  }
  return (await context.startRendering()).getChannelData(0);
}
