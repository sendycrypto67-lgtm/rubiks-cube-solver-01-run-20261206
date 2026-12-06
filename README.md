# Six-View Two-Phase Rubik's Cube Solver

[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/sendycrypto67-lgtm/rubiks-cube-solver-01-run-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/sendycrypto67-lgtm/rubiks-cube-solver-01-run-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

A Rubik's Cube solver for the [make.fun bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206): one program answers a set of ten scrambled 3x3x3 cubes with move strings as short as it can find, in the half-turn metric, inside one 60-second wall budget.

## How it works

The solver is Herbert Kociemba's two-phase algorithm (`cube.mjs` / `twophase.mjs`, the kit's own reference implementation, MIT — see `NOTICE`). The house baseline stops at its first solution of at most 22 moves. This entry searches harder, in two ways:

1. **Six views of every cube.** Each cube is solved from three phase-2 axes (U/D, R/L, F/B) and from the inverse cube, and the shortest solution found wins. A two-phase search is a lottery over its view: on the practice set the six views average 19.0 moves where any single view averages about 20.
2. **A node budget, not a clock.** Every view searches until a fixed node budget is spent, looking only for solutions shorter than the best so far. The search counts nodes, never the wall clock, so two runs write identical bytes.

On the kit's practice set (10 cubes, par 14–16) this scores **705,768** with all ten instances answered; the house baseline's first-solution answers score about 587,000 on the same set. Total run time is about 25 seconds on one CPU, inside the 60-second wall.

## Run it

Node 22, no dependencies, no network:

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` reads `/input/<id>/cube.txt` for each instance and writes `/output/<id>/solution.txt` (moves separated by spaces, at most 1,024 bytes). `NODES_PER_VIEW` sets the search nodes spent per view of a cube (default 8,000,000).

## Layout

- `main.ts` — the hand-in program: the six-view driver.
- `cube.mjs` — the cubie model and face turns (kit's baseline file, MIT).
- `twophase.mjs` — the two-phase coordinates, move tables, pruning tables and search (kit's baseline file, MIT).
- `NOTICE` — the baseline's attribution (cubejs 1.3.2, MIT).
- `LICENSE` — MIT.
