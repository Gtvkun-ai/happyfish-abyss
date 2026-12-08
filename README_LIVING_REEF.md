# HappyFish Abyss · Living Reef

Patch based on the uploaded `happyfish-abyss(5).zip`. Extract the full archive and open `index.html`; extract the PATCH over that exact source tree. Do not apply only selected JS files because the shop, sprites, simulation and saves are connected.

## Modes
- Survival: open **Rạn sống** in the side tools, or **Vườn san hô & hải quỳ của Mira** in her shop. Three starter plants, then buy new specimens with game coins (35–170). No research/unlocks. Purchase only when there is room and sufficient cash. Placement automatically finds open ground near the camera (or elsewhere if necessary). Dọn removes a specimen without refund.
- Sandbox: free planting, eight starter types, same biological simulation.
- TikTok LIVE: free chat commands `!rong`, `!sanho`, `!haiquy`; each viewer shares the existing 12-second chat cooldown, plus a global 3-second planting cooldown. Host panel (H) offers simulated chat commands and a free shop. Existing share/rescue actions still plant kelp when space is available.

## Biology
Eight types: soft algae, tall kelp, seagrass, hard coral, fan coral, luminous coral, rose anemone, blue anemone. Each has four original transparent PNG sprites (seed, adult, damaged, wilt). All are anchored to the seabed, and size is scaled by current biomass (0–100%). A newly purchased specimen starts at 32%; reaching 75% sets the maturity flag. Mature specimens below 70% show damage; <=18% show wilt. Fully destroyed specimens are removed, do not automatically regenerate, and must be replanted. Existing grazing AI consumes only plant types. Corals/anemones are stylized animals, not edible plants. Photosynthesis, filtration, nursery and Raid shielding depend on the species and current biomass. Storms, pollution, low O2, thermal stress and selected events reduce biomass. Failed Raid damages the reef, with different damage per boss. Full loss is permanent within a save. No real-money transactions.

24 clusters maximum for new planting, subject to available space. Existing saves containing more clusters remain usable. Moving maps preserves living clusters and relocates them near their original normalized coordinates, rather than generating free new ones. Old kelp records migrate to tall kelp. The existing Survival save/JSON format stores reef records in `tank.kelps` (including type, maturity and biomass). Sandbox/LIVE remain session-only like the prior base. Reset Survival now correctly clears old fish and habitat before rebuilding.

## Artwork
32 original procedural PNG sprites in `terrain/reef/`; generated from `tools/generate_reef.py` (Python, CairoSVG, Pillow). Original generated graphics only; no third-party image downloads. Existing third-party assets and licensing remain unchanged. `reef_preview.png` is a separate contact sheet for inspection.

## Tests
`node tests/reef_smoke.cjs` exercises actual JS in a simulated DOM, legacy save, transactions, stage changes, grazing, no resurrection, map preservation, nursery, shelter, pollution, Raid damage, Survival reset, Sandbox, LIVE command handler and cooldowns, integrated simulation. Five inherited smoke tests also run. Real browser validation blocked by Chromium EGL/WebGL initialization error in build environment; no measured FPS or long-run balance yet. Prices, growth and damage values are provisional. New sprites are static, animated with existing canvas sway; no new Spine files.
