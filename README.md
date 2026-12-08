[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/full-stackengineer/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/full-stackengineer/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Harbor Cup

An original 5-a-side soccer game for the [make.fun "best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
Harbor Blues vs Ember Reds, two minutes on the harbour boards, one winner.

## Play

Open `game/index.html` in desktop Chrome (serve `game/` from any static
server, e.g. `python3 -m http.server` inside `game/`). No network, no build
step, no files outside `game/`.

- **WASD / arrow keys** — move the highlighted Blue player (control follows
  the ball automatically)
- **X or mouse click** — pass toward a teammate in that direction
- **Space** — shoot; hold to charge power, release to strike. A full-power
  shot rises over the keeper.
- **Shift** — sprint. Sprinting drains stamina (the bar under your player);
  jogging restores it.
- **C** — tackle when the Reds have the ball
- **P** — pause · **M** — mute · **R** — play again at full time

## What's in the game

- Players are little figures with shirts, shorts, heads and running feet —
  not dots — and the two keepers wear distinct gold and teal keeper kits.
  Both goals are deep, red-and-white striped and netted, and the ball is
  big with a gold halo, so pitch, goals, teams and ball all read at a glance.
  A shot on goal can no longer be caught clean out of the air by a defender
  standing in the lane: fast balls belong to the kicking team until they slow.
- A full match: kickoff, a 2:00 clock counting down, goals, a full-time
  whistle and a restart — the match can end. Live match stats run under
  the scoreboard all game (shots and possession) and are repeated on the
  full-time banner, so the story of the match is visible at a glance.
- Passing that leads a moving teammate, pressing from the nearest Red,
  tackling that pops the ball loose, and shooting with height: a rising shot
  can clear the bar, a low one can beat the keeper.
- Stamina that rewards shaping a move instead of chasing the ball.
- A crowd in the stands that bounces with the excitement and erupts —
  with confetti and a fanfare — when the ball crosses the line.
- Synthesised sound only (WebAudio): kicks, the referee's whistle, the
  crowd, a goal jingle. No audio files.
- Boards keep the ball in play on the sidelines; only the goal mouth lets
  the ball cross a goal line, and only under the bar.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — pitch, teams, rules and tuning
- `game/src/physics.js` — the ball, movement, boards and posts
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound effects
- `game/src/ai.js` — pressing, marking, support runs, shooting
- `game/src/crowd.js` — the stands, excitement and confetti
- `game/src/match.js` — score, clock, phases, passes, shots, tackles
- `game/src/render.js` — pitch, players, ball, scoreboard, banners
- `game/src/main.js` — the game loop and wiring
- `main.ts` — the make.fun hand-in program (Node 22, standard library only)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of this game in Chrome

## Screenshots

The game accepts `?shot=kickoff|play|goal|fulltime`, which freezes a
showcase state (kickoff, open play, a late goal, full time) so the moment can
be captured exactly as the game renders it. The screenshots in
`screenshots/` were taken that way, in headless Chrome, of this game's own
code — nothing edited or borrowed.
