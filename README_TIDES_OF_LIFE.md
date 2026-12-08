# HappyFish Abyss · Tides of Life

Patch applies to **Living World**. Back up save JSON using Tài chính before replacing files. Full archive is standalone; use JSON export/import if localStorage differs by folder/origin.

## Calendar and weather
- Economy mode: 360 simulation seconds per day (72s at 5x). Pausing or closing the page stops time. Existing save retains its day and fraction; next day follows new clock speed. Sandbox/LIVE retain 72s/day.
- Six deterministic daily conditions (sun, rain, overcast, storm, warm current, bright moon) and next-day forecast. Weather modifies temperature target, light, O2, local current multiplier, egg progress and background tint as shown in Mira's shop. Existing disaster/raid timer remains in simulation seconds; no additional mandatory event schedule.
- Weather does not add actual rain sprites or full animated character art. The bright moon egg bonus applies throughout its designated day.

## Mira
Four individual fish per day (two same-species male/female pairs from existing species). Each is sold once with the advertised speed, immunity and courage genes, at 125–150% base price. Other genes remain randomly generated. Stock rotates at midnight, no species unlocks. Contextual dialogue comments on low oxygen, dirty water, predation, debt and upcoming events. General dock and Chợ hiếm remain available.

## Noir (fictional in-game currency only)
Borrow 500 / 1,000 / 2,000 coins. One open loan at a time. Each midnight adds 25% of ORIGINAL principal, simple interest, outstanding balance capped at 3x principal. Payment reduces outstanding balance, not future daily interest. Due at the start of calendar day `start+2` (not 48 in-game hours after borrowing). Manual repayment allowed any time. On/after due date, once per day, automatically takes cash above 100 coins, then if still owed confiscates the most valuable eligible fish at its normal current sale value. Any excess fish value is paid back. No seizure during a Raid; deferred until Raid finishes. No actual death/corpse for confiscated fish. Existing emergency restart still works but debt is not forgiven. All shop and debt data saved in existing version 1 account; imported saves validated. Old saves get empty debt and today's new stock.

## Art and licenses
- `npc/mira.png` and `npc/noir.png`: Anime visual-novel bust portraits cropped and composited from free visual novel sprite packs by **Eufasy** (`Emma` https://eufasy.itch.io/emma-visual-novel-sprite and `Alex` https://eufasy.itch.io/alex-visual-novel-sprite; non-exclusive single-user license for personal/non-profit game projects). Credit: **Eufasy** (`https://eufasy.itch.io/`).
- Legacy vector placeholders `npc/mira.svg` and `npc/noir.svg` are kept as fallback files.

## Testing
Run `node tests/tides_smoke.cjs` and the four original smoke tests. Node VM verifies deterministic calendar, breeding stock, exact displayed genes, money, debt interest once per day, partial repayment, overdue seizure, raid protection, save migration/reload, isolation and finite simulation. Browser UI, actual performance, and long-term economy balance not verified. Parameters chosen as experimental tuning, not final balance.
