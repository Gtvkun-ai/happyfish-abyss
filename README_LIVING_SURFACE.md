# HappyFish Abyss · Living Surface

Patch xây dựng từ happyfish-abyss(7).zip. Giải nén đè vào thư mục game bản (7) hoặc dùng FULL. Chạy index.html/game.html. Nên xuất save JSON trước khi cập nhật.

## Bầu trời, thời tiết, mặt nước
- Bầu trời được vẽ trong dải trên mặt nước (WATER_TOP = 92, không thay đổi tọa độ bản đồ/save). Màu nội suy theo giờ ngày/đêm; nắng, bình minh, hoàng hôn, trăng, sao và mây trôi.
- Thời tiết theo Tides.forecast ở cả Survival, Sandbox và LIVE. Survival giữ ngày 360 giây mô phỏng; hai chế độ còn lại giữ ngày 72 giây. Mưa/bão cũng áp dụng hệ số môi trường vốn có. Sự kiện Bão Sét hiện mưa bão trên mặt nước (không ghi đè dự báo ngày).
- Mưa xiên, vòng sóng elip, chớp sáng nhẹ khi bão, nhiều lớp gợn mặt nước; không phụ thuộc asset mạng. Giới hạn 100 giọt, 54 vòng sóng, 96 tia nước. Hiệu ứng theo tốc độ mô phỏng, dừng khi pause.
- Công cụ > Ngắm mặt nước: đưa camera lên trên; Xem toàn cảnh bể: fit lại toàn bản đồ (LIVE vẫn giữ giới hạn cover camera).

## Bờ đá
- Thay terrain/bank.png bằng bờ đá cuội nhiều lớp, rêu và cỏ vẽ thủ tục (1000×440, PNG trong suốt); phía bờ phải phản chiếu sprite. Cập nhật collider và điểm đậu/điểm xuống nước.
- Cá Thòi Lòi tìm bờ khi thiếu oxy, hoảng sợ, yếu hoặc đôi lúc phơi nắng khi khỏe vào ban ngày; giữ thời gian nghỉ tối thiểu rồi xuống nước, ưu tiên tránh bão nếu oxy đủ. Dùng đúng Spine cá có sẵn.

## Surface Breach
- Cá Hồi Sóng Xanh, Cá Nhái Bạc Cam, cá đàn có trait agileDodge và các cá chiến binh bơi tầng mặt/giữa phù hợp. Bạch Tuộc, cá đáy, ốc và cá lưỡng cư không dùng hành vi nhảy này. Không tạo loài Cá Kiếm mới vì bản (7) chưa có loài riêng đó.
- Cá khỏe, đủ no và thể lực, gần mặt nước có xác suất nhảy cao hơn khi mưa bọ, chơi/đuổi mồi. Quỹ đạo parabol cập nhật vị trí và Spine thật; tia nước và âm thanh splash sẵn có khi tiếp nước.
- Không nhảy trong Raid/sự kiện, duel, bão, khi kiệt sức hoặc sát bờ. Tối đa 2 cú nhảy đồng thời, cooldown cá 18–36 giây mô phỏng và cooldown chung 1.8 giây. Mỗi cú tốn 7 thể lực. Nếu sự kiện khởi động giữa cú nhảy thì hạ cá về vùng nước hợp lệ.
- Trạng thái hiệu ứng ngắn lưu trong WeakMap, không ghi đè cấu trúc save. Khi tải save giữa cú nhảy, relocateFish hiện có đưa cá về nước an toàn; không tiếp tục hoạt ảnh dở.

## Kiểm thử
`node tests/surface_smoke.cjs` (Node VM) kiểm tra màu thời gian, dự báo, quỹ đạo, tọa độ Spine, splash, giới hạn, bờ, cá Thòi Lòi, camera, chế độ chơi và lời gọi Canvas. 7 smoke test cũ cũng PASS. Chưa xác nhận giao diện, âm thanh hoặc FPS trên trình duyệt thật: Chromium chặn file URL (ERR_BLOCKED_BY_ADMINISTRATOR). Các thông số VFX và xác suất nhảy là thông số thử nghiệm.
