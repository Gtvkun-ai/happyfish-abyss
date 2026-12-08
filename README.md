# HappyFish Abyss

Game mô phỏng bể sinh thái cá 2D khắc nghiệt chạy trực tiếp trên trình duyệt (offline `file:///` hoặc web server), sử dụng **Spine 3.8.99 WebGL** cùng 20 loài cá đời mới lọc từ Happy Fish.

![Preview 20 loài cá](preview_20_fishes.png)

## Chạy nhanh

- Mở trực tiếp `game.html` bằng Chrome/Edge (double-click chạy ngay, không cần cài server).
- Mở `index.html` để xem bộ sưu tập 20 loài cá (icon + sprite sheet + JSON/Atlas).

## Cấu trúc thư mục

- `game.html` — Game bể sinh thái 2D (Ngày/Đêm, O₂, NH₃, Nhiệt độ, Boids, săn mồi, độc, lưỡng cư nhảy cạn, sinh sản, bảng soi cá thể & biên niên sử).
- `index.html` — Trang xem nhanh toàn bộ 20 cá & asset Spine.
- `fishes_bundle.js` — Gói tài nguyên nhúng offline (`iconUrl`, `sheetUrl`, `atlasText`, `spineJson`, thông số sinh thái).
- `fishes.json` — Metadata 20 loài cá.
- `icons/` — 20 icon RGBA PNG.
- `spine/<id>/` — Asset Spine `3.8.99` gốc đã giải mã (`.json`, `.atlas`, `.png`).
- `vendor/spine-webgl.js` — Runtime Spine WebGL 3.8.

## Terrain & Smart AI Edition

Mở `game.html` sau khi giải nén toàn bộ thư mục. Không mở riêng HTML trong trình xem ZIP.

- `main.js`: state, Spine initialization, spawn/despawn, controls, audio and loop.
- `maps.js`: 4 map definitions, collider geometry, `sampleEnv(x,y)`, route selection and collision.
- `ai.js`: environment simulation, traits, boids, utility, combat, breeding.
- `render.js`: background, Spine rendering, foreground, VFX and terrain debug.
- `terrain/`: 4 transparent PNG sprites generated for this update, reused as modular props across maps. Original backgrounds and Spine bundles are unchanged.

Classic scripts use shared top-level bindings, in order main → maps → ai → render. Bootstrap runs on DOMContentLoaded. No ES modules, fetch, server or CDN.

Enable **Địa hình** to display rectangular collision cores (red), size-limited cave entrances (yellow), local environment zones (cyan) and cave shelters (green). Cave roofs are visual foreground occluders; collision uses the padded cores, not pixel-perfect silhouettes. `sampleEnv` returns local temperature, oxygen, light, flow vector and shore status. Change the dropdown to rebuild terrain; fish are retained, kelp is reset to the selected map layout. `+Rong` adds plants. Audio is opt-in.

Testing: JS syntax passed. Browser logic was exercised with the real bundled Spine skeleton data but a mocked WebGL renderer, because this environment blocks file URLs. All four maps were checked for local environment, small/large cave admission and non-overlapping fish. Additional tests checked wall collision, routing and mudskipper seeking shore. Real GPU rendering and double-click startup on a local PC are not verified here.

## Living Aquarium / Polish Edition

- `life.js`: egg incubation, juvenile nursery behavior and 155 world-space plankton motes. Eggs reserve population slots, incubate at the seabed (roughly 9–17 simulation seconds at normal temperature), suffer in low oxygen/high NH3 and retain inherited genes even if a parent dies. Some schooling/fighter juveniles follow a nearby living mother for up to 34 simulation seconds, unless threatened, hungry or injured. This is stylized gameplay, not species-accurate reproductive biology. Salmon retain their post-spawning decline. Egg predation is not implemented.
- `render.js`: two depth layers of drifting plankton, soft projected seabed shadows, egg development and small hatch ripple. Water effects are optional; plankton is cosmetic and its speed is capped at 1.5x. The simulation freezes at pause.
- The **Công cụ** menu contains maintenance, temperature, maps, presets, audio and debugging. **Thả cá** collapses the dock, **Ngắm bể** hides surrounding UI and fish intent/HP indicators while preserving camera movement; Esc exits. AI intent overlays start off and can be re-enabled in the menu.
- Tested by injecting the exact game scripts into Chromium with the real Spine data and a mocked WebGL renderer: 26 species loaded, natural breeding created an egg, egg hatched into F1, juvenile selected its mother, map change relocated eggs, clearing removed eggs, plankton moved, UI toggles passed, and a short 5x simulation produced no JavaScript errors. Browser policy blocks file URLs and WebGL in this environment, so local double-click/GPU rendering remains unverified. The source remains classic offline scripts and local assets.

## AbyssDex / Field Research Update
Mở `game.html`, bấm nút `📖 Dex` hoặc nút hồ sơ trong Inspector. Xem `README_ABYSSDEX.md` để biết cách dùng và kiểm thử.
