# AbyssDex 2.0 — Personality of Life

Base: HappyFish_Abyss_Oxygen_Full.zip (20261210oxy1). Install by extracting the patch over that version or use the full ZIP. Start game.html as before. No new external dependencies or assets. No changes to fish prices, rarity, base stats or aeration progression.

## Features
- 50 individually authored profiles: nickname, daily routine, reason to keep, limitations, placement advice, researcher joke. Dex shows actual base price if economy is loaded, not a subjective power ranking.
- 16 shared habitat/route types, with per-species speed and dwell duration and deterministic route variations by ID. Curiosity gene changes excursion distance, travel speed, dwell and cooldown. Individual Dex displays a temperament inferred from existing genes; not all labels add new mechanics.
- Signature activity participates in existing utility AI. Hunger, low HP, fatigue, predators, illness, major events and duels can cancel it. Missing habitat means ordinary AI takes over. No new user chores.
- Signature observation requires a destination and continuous dwell. Real nursery boost and bloom suppression get evidence hooks; food memory observation now needs arrival, ambush needs dwell, hardy needs 10 seconds. Old unlocks remain; other original milestones still represent intent as labeled. Counted observations are throttled and are not exact totals of every action. Old saves have zero new counts; import merges maxima to avoid duplicates.
- Venomous trait now triggers existing counter-poison logic. CloakDazzle proc has short color/alpha feedback and an observation (no new Spine pose or full camouflage). No artificial glowing lure attraction implemented.

## Verification
`node tests/personality_smoke.cjs`: 50 goals and completion hooks in a controlled fixture (fish placed at target to test dwell), safety override, persisted counts. This does not establish natural completion by every species in a real mixed tank. `species_ai_smoke.cjs` tests 50 mixed fish, four maps and population cap; `abyssdex_smoke.cjs` checks unlock, rendering HTML, save and hatch. `ecosystem_smoke.cjs`, `aeration_smoke.cjs`, `economy_smoke.cjs` cover regressions. No graphical browser playtest or long-run balance measurement.
