# Pocket Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/GuaiShoui/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/GuaiShoui/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side arcade soccer game, built for make.fun's **"Make the best soccer game"** bounty. Two 75-second halves on a striped pitch under day, sunset or night skies. Azure vs Coral, keepers who dive, a crowd that bounces when the net ripples, and a Momentum meter that arms the Thunder Shot.

## How it plays

- **Move** — WASD or arrow keys. **Sprint** — Shift, drains stamina.
- **Shoot** — hold Space to charge, release to strike. A shot on the run bends.
- **Pass** — X, to the best teammate ahead of the play. **Chip** — C, a lob over a rushing keeper.
- **Switch player** — Q. **Mute** — M.
- **Mouse** — click the pitch to pass toward that spot; click near the goal to shoot at it.

**Momentum → Thunder Shot.** Completed passes, tackles and interceptions fill the Momentum meter. A full meter arms the Thunder Shot: a shot taken at full charge while armed flies faster and flatter, with screen shake and a flash. Spending it empties the meter.

**Halftime tactics.** At half time pick Attack, Balanced or Defend (keys 1/2/3). Attack presses high and shoots early; Defend sits deep and protects a lead. The opposition answers with the opposite shape.

**Weather.** Pick Day, Sunset or Night on the title screen (keys 1/2/3) — different skies, stands and floodlights.

**Feel.** Curved shots, balls pinging off the posts, keepers parrying shots to the corners, goal confetti, a bouncing crowd, and every sound (kick, whistle, cheer) synthesized live with WebAudio — no audio files.

**Determinism.** One seeded RNG drives kickoff variation, keeper guesses and confetti, so a seed always renders the same scene. The four screenshots are staged scenes from the game's own code, driven by URL parameters (`?shot=start|play|goal|end&seed=N&weather=day|dusk|night`).

## Run it

```sh
node serve.ts
# open http://localhost:8080/ in a desktop browser
```

No build step, no network: everything the game loads is a file under `game/`.

## Layout

- `game/index.html` — the page; `game/styles.css` — page chrome.
- `game/src/config.js` — tunables and palettes.
- `game/src/random.js` — seeded RNG and geometry helpers.
- `game/src/world.js` — the match: state, clock, scoring, momentum, tackles.
- `game/src/physics.js` — ball flight, posts, goal lines, player movement.
- `game/src/ai.js` — keepers, carriers, pressing and formation shape.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized WebAudio sounds.
- `game/src/render.js` — all canvas drawing: pitch, players, HUD, overlays.
- `game/src/shots.js` — deterministic staged scenes for the screenshots.
- `game/src/main.js` — the browser loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's library.
- `shots.json` — the four screenshot definitions.

## License

MIT — see `LICENSE`.
