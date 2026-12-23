import { PULSE, TUNE } from "./constants.js";
import { chapters } from "./story.js";

const artNames = ["desk", "receiver", "sill", "home", "cat-idle", "cat-look", "cat-stride-a", "cat-stride-b"];
const W = 1280;
const H = 720;
const crossings = [
  [[.934, .928], [.925, .916], [.903, .738], [.869, .624]],
  [[.869, .624], [.834, .606], [.785, .583], [.732, .57]],
  [[.732, .57], [.755, .51], [.773, .421], [.775, .415]],
];
const glowPoints = [[.937, .896, 100], [.839, .613, 117], [.752, .269, 180]];

export async function loadArt() {
  const frames = await Promise.all(artNames.map(async name => {
    const image = new Image();
    image.src = `./assets/${name}.webp`;
    await image.decode();
    return [name, image];
  }));
  return Object.fromEntries(frames);
}

function light(ctx, x, y, radius, color, amount) {
  ctx.save();
  ctx.translate(x * W, y * H);
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = "screen";
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(.15, color.slice(0, 7) + "9a");
  gradient.addColorStop(.39, color.slice(0, 7) + "2e");
  gradient.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = gradient;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function cat(ctx, art, x, y, scale, seconds, pose, facingRight = false) {
  const seated = pose === "sit" || pose === "look";
  const stride = Math.floor(seconds * 7) % 2;
  const look = pose === "look" || (pose === "sit" && seconds % 11 > 8.5);
  const image = seated ? art[look ? "cat-look" : "cat-idle"] : art[stride && pose === "run" ? "cat-stride-b" : "cat-stride-a"];
  const height = seated ? (109 + Math.sin(seconds * 3) * .9) * scale : 50 * scale;
  const width = image.width / image.height * height;
  const bob = pose === "run" ? Math.abs(Math.sin(seconds * 14 * Math.PI)) * 1.7 : 0;
  ctx.save();
  ctx.translate(x * W, y * H);
  ellipse(ctx, 0, 1, width * .42, 5 * scale, "#09100bb5");
  if (facingRight) ctx.scale(-1, 1);
  ctx.drawImage(image, -width * (seated ? .58 : .49), -height - bob, width, height);
  ctx.restore();
}

function drawCard(ctx) {
  ctx.save();
  ctx.translate(W * .807, H * .823);
  ctx.transform(1, -.1, -.58, .46, 0, 0);
  ctx.fillStyle = "#251a10aa";
  ctx.fillRect(-35, -21, 81, 51);
  ctx.fillStyle = "#baa474";
  ctx.fillRect(-38, -24, 79, 49);
  ctx.fillStyle = "#634628";
  ctx.fillRect(-29, -13, 55, 2);
  ctx.fillRect(-29, -6, 42, 2);
  ctx.fillRect(-29, 1, 61, 2);
  ctx.fillRect(-29, 14, 12, 3);
  ctx.fillRect(-10, 14, 26, 3);
  ctx.fillRect(22, 14, 12, 3);
  ctx.restore();
}

function shadePatch(ctx, x, y, rx, ry, alpha) {
  ctx.save();
  ctx.translate(x * W, y * H);
  ctx.scale(rx, ry);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, `rgba(5,13,13,${alpha})`);
  grad.addColorStop(.65, `rgba(5,13,13,${alpha})`);
  grad.addColorStop(1, "rgba(5,13,13,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function drawDesk(ctx, art, state, seconds, motion, cover) {
  if (!cover) {
    [[.578, .564], [.666, .537], [.734, .55], [.594, .475], [.683, .475], [.783, .503]].forEach(([x, y]) => {
      shadePatch(ctx, x, y, 16, 14, .93);
    });
    if (!(state.inspected & 2)) {
      ctx.fillStyle = "#04121138";
      ctx.fillRect(0, 0, W, H);
      shadePatch(ctx, .175, .613, 74, 80, .96);
    } else light(ctx, .176, .612, 97, "#7ce55836", .63 + Math.sin(seconds * 7) * .075);
  } else light(ctx, .18, .62, 97, "#79d95340", .82);
  drawCard(ctx);
  if (cover || state.beat > 0) {
    const animated = !cover && motion && state.object === 0;
    cat(ctx, art, .676, .764, 1.16, seconds * .65, animated ? "look" : "sit");
  }
}

function rain(ctx, seconds, amount, from, to) {
  ctx.lineWidth = .8;
  for (let i = from; i < to; i++) {
    const phase = ((i * 48271 + 17) % 997) / 997;
    const x = ((i * 17143) % 997) / 997;
    const y = (phase + seconds * (.075 + i % 6 * .018)) % 1;
    if (x < amount[0] || x > amount[1] || y < amount[2] || y > amount[3]) continue;
    const strength = (.04 + (i % 3) * .017) * Math.sin(y * 2.9);
    ctx.strokeStyle = `rgba(152,214,181,${strength})`;
    ctx.beginPath();
    ctx.moveTo(x * W, y * H);
    ctx.lineTo(x * W - 5, y * H + 13 + i % 10);
    ctx.stroke();
  }
}

function drawRoof(ctx, art, state, seconds, motion) {
  if (state.chapter === 2) {
    if (state.routed) {
      const elapsed = state.tick - state.routedAt;
      for (const [i, [x, y, radius]] of glowPoints.entries()) {
        const spark = motion ? Math.max(0, 1 - Math.abs(elapsed - i * 13) / 18) : 0;
        light(ctx, x, y, radius, "#f9ae455d", .17 + spark * .7);
        ellipse(ctx, x * W, y * H, 2.5, 1.7, "#bb9866");
      }
    }
    return;
  }
  const next = state.pulse;
  for (let i = 0; i < glowPoints.length; i++) {
    if (i >= next && !(i === next && state.held)) continue;
    const [x, y, radius] = glowPoints[i];
    const current = (i === next - 1 && state.travel) || i === next;
    const intensity = current ? .82 + Math.sin(seconds * 8) * .08 : .32;
    light(ctx, x, y, radius, "#f9ae455d", intensity);
    ellipse(ctx, x * W, y * H, 4, 2.3, current ? "#ffdea2" : "#bf884e");
  }
  if (next === PULSE.pattern.length && !state.travel) return;
  if (next === 0) {
    cat(ctx, art, .934, .928, .57, seconds, "sit");
    return;
  }
  const route = crossings[next - 1];
  const progress = motion ? (1 - state.travel / PULSE.travelTicks) * (route.length - 1) : route.length - 1;
  const previous = Math.floor(progress);
  const a = route[previous];
  const b = route[Math.min(previous + 1, route.length - 1)];
  const fraction = progress - previous;
  const hop = state.travel > 0 && (next !== 2) ? Math.sin(fraction * Math.PI) * .014 : 0;
  const x = a[0] + (b[0] - a[0]) * fraction;
  const y = a[1] + (b[1] - a[1]) * fraction - hop;
  if (next !== 3 || progress < 2.42) cat(ctx, art, x, y, .93 - next * .135, seconds, state.travel && motion ? "run" : "stand", next === 3);
}

export function makePainter(canvas, art) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let lastArt;
  let transition = 0;
  return (state, clock, motion, cover) => {
    const seconds = motion ? clock / 1000 : 0;
    const home = state.pulse === PULSE.pattern.length && !state.travel;
    const name = cover ? "desk" : home ? "home" : chapters[state.chapter].art;
    if (name !== lastArt) {
      lastArt = name;
      transition = clock;
    }
    ctx.drawImage(art[name], 0, 0, W, H);
    if (name === "desk") drawDesk(ctx, art, state, seconds, motion, cover);
    if (name === "receiver") light(ctx, .235, .47, 91, "#73dd423b", .44 + Math.sin(seconds * 6) * .12);
    if (name === "sill") drawRoof(ctx, art, state, seconds, motion);
    if (name === "home") light(ctx, .805, .2, 179, "#f4a24737", .75 + Math.sin(seconds * 3) * .09);
    if (motion && name !== "receiver") rain(ctx, seconds, name === "sill" ? [.3, .93, .02, .79] : [.46, .87, .04, .58], 0, 95);
    const fade = motion && !cover ? Math.max(0, 1 - (clock - transition) / 380) : 0;
    if (fade > 0) {
      ctx.fillStyle = `rgba(6,14,11,${fade * fade * .78})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
}

export function drawScope(canvas, state, seconds) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#77996d31";
  for (let x = 0; x < width; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = height / 2 - 48; y < height; y += 16) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }
  function wave(freq, phase, shape, noise) {
    ctx.beginPath();
    for (let i = 0; i <= width; i += 2) {
      const angle = (i / width) * (1.32 + freq * .18) * Math.PI * 2 + phase * .49;
      const amplitude = Math.sin(angle) * 21 + Math.sin(angle * 2 + .55) * 7;
      const grit = Math.sin(i * .41 + seconds * 25) * Math.sin(i * .275) * noise;
      if (i === 0) ctx.moveTo(i, height / 2 + (amplitude + grit) * shape);
      else ctx.lineTo(i, height / 2 + (amplitude + grit) * shape);
    }
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ebbe75";
  ctx.setLineDash([4, 5]);
  wave(TUNE.station, TUNE.phase, 1, 0);
  ctx.setLineDash([]);
  ctx.strokeStyle = "#9ef2b0";
  ctx.shadowColor = "#75e097";
  ctx.shadowBlur = 7;
  ctx.lineWidth = 2.2;
  wave(state.frequency, state.phase, 1, Math.abs(state.frequency - TUNE.station) * .6);
  ctx.shadowBlur = 0;
}
