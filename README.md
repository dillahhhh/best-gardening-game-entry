# Kebun Musim

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/dillahhhh/best-gardening-game-entry/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/dillahhhh/best-gardening-game-entry/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A 2D garden-sim game for the make.fun **Best Gardening Game** bounty
(`best-gardening-game-20261201-2200`). Plain static files, vanilla JavaScript,
no library and no network request — every visual is drawn from code.

## How to play

One season lasts **10 days**. Each day is a turn you end with the **Akhiri Hari**
button (or Space).

- **Plant** — pick the seed tool (2) and a crop (Q/W/E/R or click the seed list),
  then click an empty plot.
- **Water** — pick the watering can (3) and click a plot. Soil moisture carries
  over to the next day; dry soil stalls growth.
- **Harvest** — pick the basket (4) and click a ripe plant, then sell the basket
  at the shop (Jual Panen) to earn coins for more seeds.
- **Hoe** (1) pulls weeds and chases caterpillars away.

Four crops grow on different schedules: **Selada** (2 days), **Wortel**
(3 days), **Tomat** (5 days) and **Labu Musim** (7 days — it only fruits when
planted before day 4). Rain waters every plot for free; drought dries the soil
twice as fast. The season calendar at the top shows the day, the season
progress and the weather for today and the next two days.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshots are staged deterministically: `?shot=start|play|harvest|end&seed=N`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## License

MIT — see `LICENSE`.
