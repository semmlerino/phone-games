// Every game on the phone page, once. The build, both checks and publishing read this list, so a new game needs an entry here and icons/ID.png, and nothing else.
//   make      how the page is built, for a game that does not keep its built page in git
//   tap       where a finger starts it, if not in the middle; press: the button that does
//   started   says in the page that the game is running after that; null where a game shows nothing of the kind, and then only its opening is checked
//   plays     the same for the play itself, where something is told before it; lost.mjs taps on until then
//   asks      how often a start in a browser tab asks for the full screen, if not once; a game that never asks at all is found out by itself
export const GAMES = [
  { id: 'moth', name: 'A Light for Moth', short: 'Moth', from: 'ALightForMoth', page: 'dist/index.html', make: ['node', 'verify/build.mjs'], color: '#101a17', orientation: 'portrait', display: 'standalone', line: 'Send a wet cat home. A five-minute story, held upright.', skip: /provenance\.md$/,
    press: '#begin', started: () => document.querySelector('#layout').dataset.mode !== 'cover' },
  { id: 'line', name: 'Draw the Line', short: 'Draw the Line', from: 'DrawTheLine', page: 'DrawTheLine.html', color: '#1b2450', orientation: 'landscape', display: 'fullscreen', line: 'Draw the track with your finger. Held sideways.',
    started: () => window.drawTheLine.begun, asks: 0 },
  { id: 'sunset', name: 'Sunset Shift', short: 'Sunset Shift', from: 'SunsetShift', page: 'dist/SunsetShift.html', make: ['npm', 'run', 'build'], color: '#0d0b21', orientation: 'landscape', display: 'fullscreen', line: 'Drift down to the beach road. Held sideways.',
    started: null },
  { id: 'neon', name: 'Neon Railblade', short: 'Railblade', from: 'NeonRailblade', page: 'NeonRailblade.html', color: '#0d0b26', orientation: 'landscape', display: 'fullscreen', line: 'Run along the train roofs, sword in hand. Held sideways.',
    started: () => window.NR.state === 'run' },
  { id: 'talon', name: 'Steel Talon', short: 'Steel Talon', from: 'SteelTalon', page: 'dist/SteelTalon.html', color: '#0e6f80', orientation: 'portrait', display: 'fullscreen', line: 'Shoot the planes down and catch the pilots. Held upright.',
    tap: [206, 330], started: () => window.talon.state === 'play' },
  { id: 'orbit', name: 'Tethered Orbit', short: 'Orbit', from: 'TetheredOrbit', page: 'TetheredOrbit.html', color: '#0b0a14', orientation: 'landscape', display: 'fullscreen', line: 'Swing round the core on a line, and let go to fly. Held sideways.',
    started: () => window.__game.ui.started && !window.__game.ui.paused },
  { id: 'friend', name: 'The Load-Bearing Friend', short: 'Load-Bearing', from: 'LoadBearingFriend', page: 'LoadBearingFriend.html', color: '#0c0709', orientation: 'landscape', display: 'fullscreen', line: 'An old ram tells how it was, and every excuse comes true. Held sideways.',
    started: () => window.__game?.game.mode === 'table', plays: () => window.__game.game.mode === 'tale' },
  { id: 'follow', name: 'Follow Me', short: 'Follow Me', from: 'FollowMe', page: 'FollowMe.html', color: '#081124', orientation: 'portrait', display: 'fullscreen', line: 'You are the light on a moor at night, and everybody walks straight towards you. Held upright.',
    tap: [206, 560], started: () => window.followMe.sound.ctx?.state === 'running' },
  { id: 'night', name: 'A Thumb of Night', short: 'Thumb of Night', from: 'ThumbOfNight', page: 'ThumbOfNight.html', color: '#1a1626', orientation: 'portrait', display: 'fullscreen', line: 'It is always four in the afternoon, except under your thumb. Held upright.',
    tap: [286, 320], started: () => window.__thumb.sound.ctx?.state === 'running' },
  { id: 'thread', name: 'Loose Thread', short: 'Loose Thread', from: 'LooseThread', page: 'LooseThread.html', color: '#1c100d', orientation: 'portrait', display: 'fullscreen', line: 'Pull a thread, and an embroidered knight comes undone. Held upright.',
    tap: [206, 600], started: () => window.__game.sound.ctx?.state === 'running' },
  { id: 'feel', name: 'Fühlen', short: 'Fühlen', from: 'Fuehlen', page: 'Fuehlen.html', color: '#0b0d14', orientation: 'portrait', display: 'fullscreen', line: 'Fence by feel: your blade on theirs, until the lamp goes out. Held upright.',
    tap: [206, 540], started: () => window.__game.sound === 'running' },
  { id: 'beats', name: 'Between Beats', short: 'Between Beats', from: 'BetweenBeats', page: 'BetweenBeats.html', color: '#1a080d', orientation: 'portrait', display: 'fullscreen', line: 'You are the heart of an old knight, and he takes every beat for a feeling. Held upright.',
    tap: [206, 660], started: () => /"place":"(?!open\.rest")/.test(localStorage.getItem('betweenbeats.game.a')) },
  { id: 'salt', name: 'Pass the Salt', short: 'Pass the Salt', from: 'PassTheSalt', page: 'PassTheSalt.html', color: '#0b0910', orientation: 'portrait', display: 'fullscreen', line: 'A father, a daughter and twenty-three years of silence, and one begins with the salt. Held upright.',
    tap: [206, 560], started: null, plays: () => localStorage.getItem('pass-the-salt.opened') === '1' },
]
export const screenOf = (g) => (g.orientation === 'portrait' ? { width: 412, height: 915 } : { width: 915, height: 412 })
export const tapOf = (g) => g.tap || [450, 200]
