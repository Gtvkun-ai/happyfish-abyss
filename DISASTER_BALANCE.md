# Disaster Balance — 20261211disaster1

Install over Living Society (20261211society1). This is an incremental change-only patch; do not apply to a pre-Society build without installing the earlier update. No asset, species or save-schema change.

## Lightning
- Each bolt with exposed targets: 55% weighted target, 25% random water strike, 20% atmospheric flash above water with no strike damage or strike O2 loss. Random water strikes may hit bystanders. Aimed strikes can miss moving fish; not a fixed hit probability.
- Extra bolt chance 28%, not automatic for >=7 exposed fish. Cooldown 2.8–3.7s vs 1.85–2.40s. Water warning 1.35s vs 0.85–0.95s. Fixed warning location; hit half-width 85 vs 170, depth measured from bolt endpoint.
- Direct raw damage 6.5–15% max HP (surface x1.18) vs 12–26% (old minimum 10 HP), before existing protection and exposure multipliers. Stun .45s vs .85s, stamina -9 vs -18. At most one chain target, 40% chain chance, 125px radius, 4.5% raw max HP. Cave refuge preserved. Dodge avoids stun as well as damage.
- Environmental static damage 0.5% max HP/s (minimum .35 HP/s), stamina -5/s. Storm O2 drain .65/s or .35/s with 3 healthy reefs; water bolt -0.8 O2. Existing sediment penalty and ordinary metabolism still apply.

## Shared damage bug
The old .25 HP minimum applied even to per-step damage. Marked continuous calls (static, freezing, lava, whirlpool, ink, bleeding, Kraken grab) now use actual dt-scaled damage. Cold, outer blood moon pulse and ink HP floors are applied after modifiers. O2 drain no longer raises an already depleted tank to the event's nominal floor. Boss burst values and revenge rules unchanged; continuous boss damage now follows its intended time scaling.

## Threat indicators
Baseline 1–5 severity, not a predicted death count; the eight modern Survival natural events are rated in the event and economic status/hint. Actual threat depends on tank health, shelter, fish traits and player action. Legacy events and bosses not rebalanced. Current ratings: crab/freezing 2; thief/lightning/ink 3; vortex/volcano 4; blood moon 5. Storm was previously high-risk due to target selection and cumulative damage. No new UI panel.

## Tests
`node tests/disaster_balance_smoke.cjs` — seeded 10,000 waves, harmless lightning, collision range, depth, cave shelter, moving target, chain cap, 30 vs 60 ticks/s, safe HP floor, severity coverage. Browser visuals and long-term balance require real playtest.
