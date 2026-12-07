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
