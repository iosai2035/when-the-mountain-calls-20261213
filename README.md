[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/iosai2035/when-the-mountain-calls-20261213/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/iosai2035/when-the-mountain-calls-20261213/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls

An original desktop-browser ASCII roguelike. One adventurer (`@`) crosses a
seeded mountain pass of **nine connected regions** — Pine Foothills, Scree
Slope, Tarn Lake, Icefall, Wind Ridge, Dark Cave, Shrine Hollow, Beast Den,
Summit Gate — one keyboard turn at a time.

Each seed sets exactly **one quest**: recover the Sun Relic, break the pass
curse, or drive out the Pass Beast. A **true clue** (panel + `◆` map marker)
always points the way. **Gear found in the pass gates danger**: rope makes
scree safe, crampons hold on ice, a lantern keeps sight wide in the dark
cave, a ward charm halves curse/venom, a spear bites brutes and the beast.
Hazard shortcuts exist everywhere, so no route is ever soft-locked — gear
decides what is *safe*, nerve decides what is *fast*.

When the quest is done, the **return journey changes the pass**: rockfall
(`R`) seals old paths, meltwater (`~`) floods low ground, fresh beasts move
in. Reach the home gate `G` to win. Death ends the run. Either way the run
reports its outcome: seed, regions crossed, turns, cause.

## Tactical combat (the heart of the game)

Every foe **telegraphs next turn's attack**: red tiles show exactly where it
will strike, and the encounter panel spells out your concrete options with
costs. Ordinary encounters are decision puzzles:

- **Stalker `s`** strikes your tile; **Spitter `p`** aims a red line (pine
  cover `T` blocks it); **Brute `O`** winds up a 3×3 slam; **Thief `t`**
  steals a flare/ration and flees; the **Pass Beast `B`** slams for 4.
- Terrain matters: high ground `^` (+1 dealt, −1 taken), ice `*` slides you
  without crampons, scree `:` drains stamina and slips without a rope,
  bridges `=` choke movement, water `~` saps stamina.
- Gear verbs with trade-offs: **brace** (halve damage, regain stamina),
  **shove** (push a foe 2 tiles — into ice/water/scree for +2 hazard damage,
  costs stamina), **flare** (limited; blinds every foe within 3, cancelling
  telegraphs), **rope-pull** (drag a foe off its telegraph), **ration**
  (limited healing).

## How to play

- Move: arrows / WASD / vi keys (`hjkl`, diagonals `yubn`); bump a foe to attack
- `.` wait · `Shift+B` brace · `X` then direction: shove · `F` flare ·
  `R` rope-pull · `Shift+E` eat ration · `Enter` new seed after a run ends
- Pickups are automatic. Field of view has explored-memory dimming.
- `?seed=yourword` in the address picks a deterministic mountain.
  Screenshot staging: `?shot=cover|encounter|return|end&seed=falcon-97`.

## Run it

```
node serve.ts        # then open http://localhost:8080
MAKEFUN_OUTPUT_DIR=out node main.ts   # build the make.fun dossier
```

Plain JavaScript ES modules, no network requests, no external assets, no WASM.

## Screenshots

1. **Cover** — title, seeded foothills, quest + true-clue panel, legend.
2. **Encounter** — brute slam, spitter line and stalker strike all
   telegraphed in red, with the options panel pricing each answer.
3. **Return** — quest done; rockfall and meltwater have changed the pass.
4. **End** — run outcome: seed, regions crossed, turns, kills, cause.

## Credits

ASCII art & code: original, built for make.fun; no external assets.
