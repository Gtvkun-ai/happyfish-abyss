# HappyFish Abyss — Soundscape patch (CHANGE ONLY)

Cơ sở: `happyfish-abyss-living-aquarium.zip` (26 loài, có life.js). Giải nén patch trực tiếp vào thư mục có `game.html`, chấp nhận ghi đè 4 file cũ. Không cần thay asset Spine, terrain, background, maps.js hoặc render.js. Không dùng patch này với phiên bản trước Living Aquarium vì sẽ thiếu các dependency hiện có.

Mở game.html bằng Chrome/Edge. Công cụ → Âm thanh: BẬT. Mặc định tắt để tuân thủ autoplay. Bốn thanh điều chỉnh tổng, môi trường, sinh vật và giao diện. Nhạc nền và giọng nói không nằm trong phạm vi patch.

## Nội dung
- audio_bundle.js: 78 WAV PCM gốc 24 kHz/16-bit nhúng Base64 (6 stereo loop, 72 mono SFX). Các file được giải mã trực tiếp bằng Web Audio, không fetch/CDN/HTTP.
- audio.js: mixer, pan stereo theo camera, giảm âm theo khoảng cách, low-pass vùng tối, pitch theo cỡ cá, fade ambience, cooldown, giới hạn 18 voice SFX và compressor.
- game.html, main.js, ai.js, life.js: thay âm oscillator cũ, nối các sự kiện với SFX và UI mixer.
- 4 loop môi trường: hang, thác, rong, đầm; 2 loop phụ: mưa, sục oxy.
- 24 loại SFX (3 biến thể): bite, kill, nip, dash, flee, feed, meat, eat, graze, scavenge, bubble, spawn, egg, hatch, mutation, heal, poison, water, plant, alert, ui, map, death, splash.

Kiểm thử: Node syntax; Chromium Web Audio thực giải mã đủ 78 WAV, khởi tạo đủ 6 loop, cooldown, attenuation, mute/re-enable và mixer; tích hợp với game 26 loài, trứng nở F1, đổi map, mưa, thay nước, hỗn chiến 5x ngắn không lỗi JS. Do môi trường không cấp WebGL, renderer Spine giả lập trong test tích hợp. Chưa nghe kiểm âm qua loa/tai nghe vật lý hoặc xác nhận mở file:/// trên máy người dùng.
