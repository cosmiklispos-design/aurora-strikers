[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600) [![rank](https://make.fun/badge/best-soccer-game-20261207-1600/cosmiklispos-design/aurora-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600) [![reward](https://make.fun/badge/best-soccer-game-20261207-1600/cosmiklispos-design/aurora-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Aurora Strikers

A fast top-down 5-a-side soccer game — **Aurora FC vs Ember United**, 2:00 on
the clock. You are Kai #9: dribble past defenders, sprint down the wing,
and shoot for the far corner. First to lead at full time wins.

## Play

- **Move:** WASD or arrow keys
- **Shoot:** Space, or click where you want the ball to go
- **Sprint:** Shift (watch the stamina bar)
- **Pause:** P · **Restart:** R · **Kick off:** Enter

The match has real rules: kick-offs after every goal, goalkeepers who guard
their line, a two-minute clock, a goal celebration, and a full-time result
screen with the shot count. Sound is synthesized live with WebAudio —
whistle, boot on ball, crowd swell on a goal — no audio files.

## Run it

```bash
node serve.ts        # then open http://localhost:8080
```

`game/` is plain static files — no build step, no network requests. `main.ts`
(Node 22, standard library only) hands the game in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`.

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, staged deterministically
with `?shot=start|play|goal|end&seed=1`.

## Entry

Built for the [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty on [make.fun](https://make.fun) — $100 USDC, 50 paid places.
