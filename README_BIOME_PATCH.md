HappyFish Abyss — Living Biome polish patch

Files included:
- game.html
- render.js
- biome.js

Patch contents:
1. Map polish / living-biome layer
- moving caustics in bright maps
- waterfall mist + surface foam
- kelp forest spores / glow motes
- marsh bog bubbles + drifting debris
- subtle cave glow motes
- drifting leaves / duckweed / debris on the water surface
- bottom silt puffs when fish disturb the sand / mud

2. Eggs polish
- egg styling by habitat: kelp-attached, rock-attached, bubble-nest, sand/mud
- multi-egg clutch visuals
- visible embryo stage and crack stage
- improved hatch ripple / shell fragment visuals

3. Plankton polish
- three visual plankton families: phyto / zoo / glow
- fish disturb and scatter nearby plankton
- more layered front/back depth behavior

4. Vegetation polish
- kelp bends more when fish pass through

Notes:
- No new external art dependency was required.
- biome.js overrides some visual functions from life.js/render.js but does not alter fish data format.
- Designed for the current split-file build from happyfish-abyss(3).zip.
