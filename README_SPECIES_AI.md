# HappyFish Abyss — Species AI / Living World Update

## Cài đặt
- Bản FULL: giải nén toàn bộ và mở `game.html` (không cần cài thêm thư viện).
- Bản CHANGE-ONLY: giải nén đè vào đúng thư mục chứa `game.html` của bản gốc happyfish-abyss.zip ngày 08/12/2026. Giữ nguyên assets và các file JS còn lại.
- Bật `🐟 Đời sống cá` (mặc định bật), bật `🎯 Ý định`, chọn cá để xem cấp AI, tính cách, số điểm ký ức, thứ bậc và bệnh nhân gần nhất nếu có.

## Nội dung
- 26 hồ sơ loài được gán rõ theo ID trong `species_ai.js`, dựa trên traits/profile vốn có. Cấp 1–5 mô tả độ phức tạp gameplay, không phải IQ sinh học.
- Core Utility AI cũ tiếp tục điều khiển sinh tồn, combat, sinh sản, boss và LIVE. Lớp bổ sung dùng chung module; không cần LLM hay một AI riêng hoàn toàn cho mỗi loài.
- Hai gen mới `curiosityGene`, `socialGene` di truyền có biến thiên nhẹ; mức biểu hiện bị giới hạn bởi bản năng của từng loài. Loài sống đơn độc không tự nhiên kết bạn chỉ vì có gen xã hội cao.
- Trí nhớ vị trí từ các lần ăn, bị cắn, gặp kẻ săn mồi. Mỗi cá giữ tối đa 0–8 ký ức, hết hạn sau 75 giây mô phỏng, có trọng số. Ký ức tác động lên lựa chọn tuyến đường, nơi kiếm ăn, vùng nguy hiểm và điểm thoát thân. Không bảo đảm điểm cũ còn thức ăn.
- Ốc thu vỏ khi bị đe dọa; cua/ốc/cá đáy sàng cát/kiếm ăn; tép và cá ăn rong ưu tiên rong. Cá sống theo đàn có mức kết đàn, kết bạn và chơi khác nhau.
- Cá bác sĩ lập điểm trạm, nhớ bệnh nhân gần nhất; cá tầng mặt, cá lạnh, cá hoạt động đêm, cá thòi lòi có hướng tuần tra riêng; cá hồi đi hướng thượng nguồn trước mùa sinh sản.
- Cá lươn, cá hang, cá mào gà ưu tiên hang phù hợp kích thước. Cá Hồng Ngắn giữ lãnh thổ độc quyền khi có hang trống, có ổ trứng và bảo vệ con; không còn mặc định mọi cá đàn đều giữ trứng/chăm con khi lớp mới bật. Cá Bourbon có thứ bậc và chỉ cá trưởng thành lớn nhất chuyển giới khi đàn toàn cùng giới; cooldown 120 giây.
- Các kỹ năng săn, độc, dọn đáy, lẩn tránh, events, arena, âm thanh và LIVE gốc vẫn còn. Không thay đổi sprite hoặc asset.
- Trí nhớ vị trí là theo map, reset khi đổi map; tắt Đời sống cá xóa ký ức/đời sống mở rộng. Không bổ sung save/load toàn bộ bể trong patch này.

## File thay đổi
`game.html`, `main.js`, `ai.js`, `behavior.js`, `life.js`, `biome.js`, `species_ai.js`; thêm README và `tests/species_ai_smoke.cjs`.

## Kiểm thử
- `node --check` cho tất cả JavaScript.
- `node tests/species_ai_smoke.cjs` (Node.js, không cần package) chạy source mô phỏng với DOM/Spine giả lập: 26 loài, nhiều bước AI, ký ức, thu vỏ, gen, giữ hang, trứng, đổi đủ 4 map, bật/tắt, chạm giới hạn 65 sinh vật/trứng.
- Chromium trong môi trường thực thi chặn cả file:/// và localhost, vì vậy chưa kiểm tra được WebGL, audio, FPS hoặc phiên TikFinity thực. Cần test trực tiếp trên trình duyệt của bạn.
