# Everyday AI / Đời sống cá

Patch cho đúng bản `happyfish-abyss(3).zip`. Giải nén vào thư mục gốc game và ghi đè. Mở game.html (hoặc index.html như trước). Không cần server, không thêm thư viện, không sửa bundle Spine, hình ảnh, âm thanh hoặc quà LIVE. Bật/tắt trong Công cụ → Quan sát & kiểm thử → Đời sống cá. Bật Ý định để quan sát icon, hoặc chọn cá để xem cá tính và UID bạn bơi.

## 9 trạng thái mới
- forage: cá tìm vùng phù du có trữ lượng 0–100, ăn giảm trữ lượng; vùng có ánh sáng, O2 cao tái tạo nhanh hơn. Thức ăn tự nhiên cũ vẫn là nguồn bổ sung giảm tốc độ khi bật tính năng.
- buddy/play: cá hiền cùng loài chủ động gặp nhau, nhớ UID bạn bơi, bám theo và đổi vai đuổi bắt mỗi 2,4 giây; không sát thương, không EXP. Trò chơi kéo dài 5–9 giây, có cooldown 18–33 giây sau khi kết thúc. Ưu tiên sinh tồn cao hơn.
- home/roam/snooze: nhớ chỗ quen, đi qua nhiều địa điểm, dừng nghỉ 2–6 giây. Cá tò mò đi xa hơn, cá thích yên tĩnh về nhà thường xuyên hơn. Các trait chuyên biệt như lươn phục kích, cá mù, ốc/cua, Thòi Lòi tiếp tục dùng logic cũ.
- surf: ở map Bờ suối thác, cá khỏe bơi ngược rồi thả trôi theo dòng; có giới hạn thời gian và cooldown.
- eggRaid/guard: cá ăn thịt, rỉa vây hoặc ăn xác đủ đói có thể tấn công trứng khác loài (38 HP/lần). Bố/mẹ ở gần có thể xua đuổi kẻ ăn trứng nếu đủ khỏe và không có nguy hiểm lớn; không gây sát thương trong hành vi xua đuổi. Trứng bị phá được giải phóng slot như trứng chết do môi trường.

Logic nằm trong behavior.js, các hành vi thêm vào Utility AI cũ. Nhật ký được giới hạn một tin đời thường mỗi 5 giây mô phỏng. Đổi map giữ UID bạn bơi, tạo lại địa điểm và nguồn thức ăn. Dọn bể xóa dữ liệu đời sống. LIVE Auto Director có thêm cơ hội bắt cảnh chơi đuổi, giữ ổ, cưỡi dòng, ăn trứng; cảnh chiến đấu vẫn được ưu tiên. Không sửa mapping quà hoặc MC.

## Kiểm thử
- Kiểm tra cú pháp Node cho các file JS thay đổi.
- Chạy logic bằng VM với các hàm thật của main.js, maps.js, ai.js, life.js và dữ liệu 26 loài trong bundle; thay DOM/Spine rendering và audio bằng mock.
- Các tình huống: ăn phù du, kết bạn hai chiều, chơi không gây sát thương, cá dữ ngắt trò chơi, mất bạn sau khi chết, trứng bị ăn và mất slot, bảo vệ trứng, bật/tắt, đổi map.
- Stress ngắn: 65 cá trong mỗi map, 150 bước 0,033 giây; kiểm tra tọa độ hữu hạn và collider (ngoại trừ cá đang lên cạn hợp lệ).
- Mô phỏng 26 loài với cập nhật môi trường liên tục gần 60 giây mô phỏng ở Bờ suối thác.

Chưa playtest WebGL/audio thật, chưa thử kết nối TikTok LIVE thực tế hoặc cân bằng sinh thái nhiều giờ. Các hành vi xã hội là cách điệu phục vụ sandbox, không phải mô hình tập tính sinh học chính xác từng loài. Không có lưu trạng thái qua lần đóng/mở trang mới.
