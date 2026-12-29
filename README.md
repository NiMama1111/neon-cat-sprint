# Neon Cat Sprint — 60-Second Arcade

[![make.fun](https://make.fun/badge/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31.svg)](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31)
[![rank](https://make.fun/badge/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31/NiMama1111/neon-cat-sprint/rank.svg)](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31)
[![reward](https://make.fun/badge/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31/NiMama1111/neon-cat-sprint/reward.svg)](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31)

An entry for the [make.fun Neon Arcade Sprint bounty](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31):
the best 60-second arcade game.

**Eat stars. Dodge death. Beat the clock.**
**One minute. One cat. No brakes.** A neon cat sprints a three-lane
midnight track through **five districts, twelve seconds each** — Neon
Docks, Drone Alley, Shifting Yards, Laser Heights and the Aurora Storm.
Every district repaints the city, changes the weather and unlocks a new
hazard: barriers to jump, gates to dodge, drones that punish jumping,
barriers that shift lane, and laser walls with one safe gap. Every star
feeds a combo multiplier up to ×8; **risk stars** parked beside hazards
pay double; a full aurora meter unleashes a screen-clearing **surge**.
Every crash costs 3 seconds, the combo, and half the meter. The last ten
seconds are a star frenzy — everything pays double.

## How to play

- **Space / W / tap** — jump (clear low barriers, grab high stars)
- **↑ / ↓ (or swipe)** — switch lane
- **→ / Shift** — dash: brief speed burst for bonus distance points
- **X / E (or swipe left)** — aurora surge when the 🌌 meter is full
- **D** — daily challenge (same seeded track for everyone, all day)
- **A** achievements · **L** local leaderboard · **C** cat skin
- **P** pause · **M** sound · **H** help · **R** back to title

Eat **stars** to raise the combo, grab a **fish** for +2 seconds, and skim
past hazards for near-miss bonuses that charge the aurora meter. Fourteen
achievements unlock cat skins; the top ten runs live on the local
leaderboard, and the results screen breaks down where every point came
from.

Plays offline in a desktop browser: open `game/index.html`, or run
`node serve.ts` and visit http://localhost:8080.

## Strategy notes

- **Combo is the score.** A star at ×8 is worth eight stars at ×1, so
  protect the chain: one clean lane change beats one greedy star.
- **Jump late.** Barriers are cleared at the top of the arc; jumping early
  lands you on the next one.
- **Fish are time.** A +2s fish in the final stretch is worth more than
  any star — detour for it.
- **Dash on straights.** Dashing multiplies distance points but shortens
  your reaction window; save it for empty track.
- **Risk stars are the economy.** Double points and triple aurora charge,
  priced in crash risk. Take them at high combo, skip them at ×8.
- **Surge late, not early.** A surge in Laser Heights or the Aurora Storm
  shatters far more hazards than one in the Docks.
- **Drones invert your instincts.** The jump that saves you everywhere
  else kills you in Drone Alley — run underneath.
- **Final ten seconds:** stars pay double. Spend the surge, take the
  risk stars, protect nothing.
