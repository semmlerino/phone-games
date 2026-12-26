# Phone games

Six small browser games that install on an Android phone and play without internet: https://semmlerino.github.io/phone-games/

- **A Light for Moth**: a five-minute story, held upright.
- **Draw the Line**: draw railway track with a finger, held sideways.
- **Sunset Shift**: a drifting cruise, held sideways.
- **Neon Railblade**: a swordsman on the train roofs, played with one thumb, held sideways.
- **Steel Talon**: a jet, its pilot and everybody he catches, played with one thumb, held upright.
- **Tethered Orbit**: a fighter on a line round a walking core, played with one thumb, held sideways.

Open the page in Chrome, choose a game, tap **Install**.

## How it is made

The games live in their own folders. `node tools/build.mjs orbit` copies the finished build of the games you name from beside this folder (or from `GAMES=/path`), adds the icon, manifest and offline copy, and writes their folders (`moth/`, `line/`, `sunset/`, `neon/`, `talon/`, `orbit/`) and `index.html`; do not edit those by hand. The other games stay as published. A game whose folder holds no phone version (`needs` in the list) keeps its published copy. Tethered Orbit comes from its worktree `TetheredOrbit-phone` until that branch is merged. Draw the Line comes from its branch `pause-button-phone` (`at` in the list) until its newer version is approved for the phone. `node tools/check.mjs` opens each at phone size, with the network off, and asks Chrome whether it can be installed; give it the web address to check the published copy. Pushing to `main` publishes. `node tools/lost.mjs` kills Chrome's graphics process in the middle of every game and looks whether any picture is gone for good.
