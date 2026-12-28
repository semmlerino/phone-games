# Phone games

Thirteen small browser games that install on an Android phone and play without internet: https://semmlerino.github.io/phone-games/

- **A Light for Moth**: a five-minute story, held upright.
- **Draw the Line**: draw railway track with a finger, held sideways.
- **Sunset Shift**: a drifting cruise, held sideways.
- **Neon Railblade**: a swordsman on the train roofs, played with one thumb, held sideways.
- **Steel Talon**: a jet, its pilot and everybody he catches, played with one thumb, held upright.
- **Tethered Orbit**: a fighter on a line round a walking core, played with one thumb, held sideways.
- **The Load-Bearing Friend**: an old ram tells how he carried a knight, played with one thumb, held sideways.
- **Follow Me**: a light on a moor at night, and whoever sees it walks towards it, played with one thumb, held upright.
- **A Thumb of Night**: a harbour street where it is night only under the thumb, held upright.
- **Loose Thread**: a tapestry of a lost battle, unpicked with one thumb, held upright.
- **Fühlen**: a fencing hall at night, two blades that touch, played with one thumb, held upright.
- **Between Beats**: a paper theatre, and under the thumb the heart of the knight on its stage, held upright.
- **Pass the Salt**: a father and a daughter at a snowed-in kitchen table, played with one thumb, held upright.

Open the page in Chrome, choose a game, tap **Install**.

## How it is made

The games live in their own folders, next to this one (or under `GAMES=/path`), each a single game with controls for the PC and for the phone. In each, the git tag `on-phone` marks the version that is published here, so newer work there never slips out.

- `node tools/build.mjs orbit` builds the games you name from their tags, adds icon, manifest and offline copy, and writes each one's folder (`orbit/`, `neon/`) and `index.html`; do not edit those by hand. `versions.json` records which commit each folder was built from; when a tag says something else, the build stops and leaves the published copy alone. With every tag right, `node tools/build.mjs all` changes nothing.
- `node tools/publish.mjs orbit=REF` brings a newer version of one game here: it builds that commit, runs both checks below and lists what would go out, and sends nothing. After the owner's yes, `node tools/publish.mjs --send orbit=REF "What is new"` sends exactly that, waits until every file is live, checks it there and moves the tag, here and on GitHub. Broken off, run it again.
- A new game needs an entry in `tools/games.mjs` and `icons/ID.png`, 512 by 512, with everything that matters inside the round mask (a circle of 410). Commit both, then publish it like any other.
- By hand: `node tools/build.mjs orbit=REF` builds a newer version, and `node tools/build.mjs --mark orbit=REF` moves the tag, but only if `origin/main` holds that version.
- A small fix for the phone, when the game's folder is already ahead: branch from `on-phone`, fix, publish that branch, and merge it into the game.
- A tag moved by hand is local until `git push --force origin on-phone` in the game's repository, which also sends the commits it stands on. A fresh clone has it; an older checkout keeps its old one until `git fetch origin --force tag on-phone`.

`node tools/check.mjs` opens each at phone size, with the network off, and asks Chrome whether it can be installed; give it the web address to check the published copy. Pushing to `main` publishes. `node tools/lost.mjs` kills Chrome's graphics process in the middle of every game and looks whether any picture is gone for good.
