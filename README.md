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
