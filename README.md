# Token Radar — pre-token protocols ranked by implied value

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/KarinAryani/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/KarinAryani/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar for make.fun's “Build the best token launch radar” bounty ($1,325 in USDC). It ranks pre-token protocols by what a token would be worth if the protocol's record stayed as it is — an implied value, never a prediction that a token will launch — and gives every ranked protocol an 8-step farm plan.

## Model (radar-2)

Implied value is built from the sealed DefiLlama snapshot alone (`input/snapshot.json` in the kit; the program reads `/input/snapshot.json` when run by the grader):

1. **Comparables.** Each category's multiple is the median market-cap / TVL of its live-token protocols, winsorised at 3x, shrunk toward the global median (0.205) with a prior of 3 protocols, clamped to 0.05–0.50. A category with one live protocol barely moves off the global median; one with fifteen does.
2. **Growth.** 7-day TVL change, clamped to [-50%, +100%], at weight 0.6.
3. **Maturity.** Age since first listing ramps 0.70 → 1.00 over 730 days, then decays to 0.85 by 1,460 days — a protocol listed four years ago with still no token is more likely never to launch than about to.
4. **Breadth.** +0.02 per extra chain, capped at 1.08.

`implied = round(TVL × category_multiple × growth × maturity × breadth)`, with a low/high range from the category's 25th/75th percentile ratios. Confidence (high/medium/low) is reported separately from value: it says how much evidence the multiple rests on. No protocol name is special-cased; the same function scores every row.

The board covers all 40 watchlist protocols (≥$50M TVL, no token) plus the 160 largest pre-token protocols below the floor — 200 rows. Live-token protocols are set aside with their market caps shown.

## Dashboard

A static page, no framework and no network: ranked board, top-5 spotlight, search + category / chain / min-TVL filters, a detail view per protocol with the full model breakdown and a tick-off farm plan, a category summary, the comparables table, and a model sandbox (growth weight and multiple scale) for what-if re-ranking. The sandbox never changes the submitted ranking in `board.json`.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
# then open out/dashboard/index.html in a browser
```

Requires Node.js 22 or later, standard library only — no install, no build step. `main.ts` reads the snapshot, writes `board.json` and `data.js` to `/output`, copies `dashboard/` and `screenshots/` there, and writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yqyfw26g&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
