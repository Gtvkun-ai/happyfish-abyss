# HappyFish Abyss — Final Event Balance (20261211balance2)

Apply over Disaster Balance build 20261211disaster1 (which already includes Living Society). Back up your game folder and save first. No asset or save schema changes. All changed scripts have cache-busting version strings.

## Changes
- Blood Moon: damage 1.40x, speed 1.25x, attack cooldown 0.85x, lifesteal 28%, staggered frenzy windows 3.5s/8s per fish, no frenzy while actually hidden in a cave. Restrict non-combat frenzy to high aggression and non-herbivore/detritivore/scavenger diets, reduce target size cap. Vampire pulses every 3.5s, inner damage 8% (min 4), outer damage 2.5% (min 2), less bleeding, healing and oxygen loss, no extra generic attack buff. Vampire bites 15% max HP (min 8) with 1.5s bleed, 2.2s cooldown.
- Tiger Shark: 3.5s bleed instead of 4.5s; all event bleeding ticks at 2.8% max HP/s instead of 4.5%, partial final tick handled; one hit per fish per charge. Retains 22% base charge hit and enrage.
- All failed raids: execute floor(exposed count * (0.08 + 0.72 * remaining boss HP fraction)) in Survival; full failure still 80%, near win ~8%. Scale remaining fish damage, debuffs, water pollution, oxygen, temperature and reef/terrain damage by 0.25 + 0.75 * remaining HP fraction. Count destroyed mushroom clusters in original total max HP. Sheltered fish remain protected from direct retreat damage. Sandbox execution count unchanged. Victory rewards unchanged.
- Volcano: water temperature max 35C; direct oxygen drain 1.05 points/sec (0.75 with >=3 healthy reefs), NH3 0.5 points/sec. Local vents/bombs unchanged; low oxygen remains possible in crowded tanks.
- Freeze: 22s duration, 2% near-surface and 0.65% deeper base HP/s with existing floors, 9% cold pulse every 5.4s, stamina drain 5/s near surface and 2/s deeper when exposed; cold lovers immune to these event effects. Natural recovery can counter damage.
- Ink octopus: per-cloud O2 drain 0.42/s and NH3 increase 0.36/s; keep wiping/click counterplay.
- Reef crab: speed 105, 14 reef HP per snip, snip cooldown 1.45s; four-hit counterplay and minimum reef HP 4 remain. No new direct damage to fish.
- Legacy white fungus outbreak: additional infection attempts scale with NH3 (0.10–0.42/s), target uninfected fish excluding envHardy; existing disease recovery/treatment preserved. This legacy event is not added to the regular Survival pool.
- Lightning and whirlpool, seal thief, other boss in-combat mechanics and all blessings unchanged (shared bleed rule applies to all event bleeds). No new event added.

## Test results
All 17 smoke scripts passed on final source. New regression tests: retreat 1%/50%/100% HP, shelter, original multi-actor max HP, reef crab 3 bites in 5s (100 -> 58 reef HP). Headless audit uses 50 mixed fish, 30 simulation steps/sec, no rendering, seed 12345 unless specified, and tracks HP across original population including dead fish as zero.

| Event/config | Before: survivors / HP% | After: survivors / HP% |
|---|---|---|
| Blood Moon mixed 12345 | 10 / 15.1 | 33 / 54.7 |
| Blood Moon mixed 54321 | 8 / 12.7 | 39 / 66.6 |
| Blood Moon shelter 12345 | 33 / 51.1 | 47 / 87.5 |
| Blood Moon peaceful 12345 | 32 / 53.9 | 47 / 89.9 |
| Volcano mixed | 47 / 42.1 | 49 / 69.1 |
| Shark mixed 12345 | 44 / 88 | 48 / 96 |
| Shark mixed 54321 | 48 / 96 | 50 / 100 |
| Lightning mixed | 50 / 98.6 | 50 / 98.6 |
| No event, 28s, mixed | 47 / 86.9 | 47 / 87.4 |

The comparative scenarios are controlled headless runs, not statistical forecasts. Some simulations of unchanged or unrelated events were run before final Blood Moon-specific cave condition and retreat-log text adjustment; those changes do not affect those events. No post-event recovery phase, live-browser performance or mobile UI verification. Volcano can still end at 5% O2. Freeze can remain nearly nonlethal in a healthy tank; assess stamina and environmental effects, not deaths alone. Test results do not mean all threats should kill the same number of fish.
