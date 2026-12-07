# soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/GuaiShoui/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/GuaiShoui/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Pocket Cup** — a 5-a-side arcade soccer game you can finish in one sitting. Two 75-second halves, kickoff to full time: dribble, pass, charge a shot, chip the keeper, and fill the Momentum meter to arm the Thunder Shot. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

Three decisions make it more than kick-and-chase:

- **Momentum → Thunder Shot** — completed passes, tackles and interceptions fill the Momentum meter. A full meter arms the Thunder Shot: hold Space to a full charge and the shot flies faster, flatter, with screen shake. Spend it, or hold it for the moment that matters?
- **Halftime tactics** — at half time pick Attack, Balanced or Defend. It changes how both lines play the second half: Attack presses high and shoots early, Defend sits deep and protects a lead. Your first-half score should change your answer.
- **Chip shot (C)** — a lob that arcs over a rushing keeper. It beats a dive, but it is slower and less accurate than a driven shot: use it when the keeper commits, not from distance.

And the little things: sprinting drains stamina, curved shots bend when you shoot on the run, the ball bounces off the posts, the keeper parries shots to the corners, the crowd bounces when a goal goes in, and every sound — kick, whistle, cheer — is synthesised in the browser, so the game ships no audio files.

Pick your weather on the title screen: Day, Sunset or Night under the floodlights.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No install, no network — the whole game is static files under `game/`. Keyboard: WASD / arrows to move, Space to shoot (hold to charge, release or hold to full), X to pass, C to chip, Shift to sprint, Q to switch player, M to mute. Mouse: click the pitch to pass toward that spot, click near the goal to shoot at it.

---

<sub>Entered on [make.fun](https://make.fun/?ref=b1ez779p&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
