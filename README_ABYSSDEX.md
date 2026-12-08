# HappyFish Abyss — AbyssDex / Field Research Update

## Cài đặt
- FULL: giải nén vào một thư mục mới, mở `game.html`.
- CHANGE-ONLY: giải nén đè vào thư mục **Species AI / Living World Update** (bản nâng cấp ngay trước AbyssDex). Nếu đang dùng bản cũ hơn, dùng FULL để có đủ module AI.
- Bấm `📖 Dex x/26` ở thanh công cụ phía trên bể, hoặc chọn cá trong bể rồi bấm `📖 AbyssDex · Hồ sơ cá thể`. Nút đóng và Escape để thoát. Không mở Dex trong chế độ LIVE để không che màn hình phát trực tiếp.

## Hệ thống
- 26 hồ sơ, đánh số cố định theo ID loài; dùng icon gốc nhúng trong FISH_BUNDLE, không tải ảnh bên ngoài.
- 89 mốc tập tính riêng, chỉ ghi nhận khi mô phỏng phát sinh sự kiện tương ứng hoặc AI chọn đúng ý định/trạng thái được lấy mẫu. Một số mục ghi nhận lựa chọn hành vi (ví dụ đi tìm mồi), không khẳng định hành vi đã hoàn thành. Mục hành động như chữa nấm, đẻ, nở, rỉa vây, ăn xác có hook trực tiếp tại lúc thực hiện.
- Loài chưa gặp hiện bóng đen. Khi thả cá, preset tự thả cá, hoặc cá con nở, hồ sơ mở tự động. Bể Cân Bằng mặc định vì thế mở sẵn các loài đang có mặt. Tên và mô tả là sinh vật giả tưởng của game; HP/ATK/tốc độ/AI lấy từ profile hiện có, không phải dữ liệu động vật ngoài đời.
- Danh mục tìm không dấu, lọc nhóm và trạng thái nghiên cứu; tiến độ 26 loài, 89 tập tính và 26 loài đã có cá con nở.
- Hồ sơ loài: mô tả, gợi ý quan sát, chỉ số cơ sở, tập tính đã ghi nhận, ngày/map lần đầu, lượt xuất hiện, trứng, cá con, thế hệ cao nhất, tử vong do mô phỏng, biến thể.
- Hồ sơ cá thể: tuổi, giới, HP, no, thể lực, ý định, dòng dõi, cha mẹ, gen, tính khí, trí nhớ và tối đa 30 mốc nhật ký của cá đang sống. Theo dõi cá bằng camera. Nhật ký cá thể chỉ tồn tại trong phiên bể hiện tại.
- Sổ loài tự lưu localStorage (khóa happyfish.abyssdex.v1) khi có thay đổi, đóng sổ hoặc thoát trang. Xóa bể/đổi map không xóa sổ. `Xuất sổ` lưu JSON; `Nhập sổ` hợp nhất mốc và dùng giá trị lớn hơn cho bộ đếm, không cộng trùng. Nếu trình duyệt hạn chế localStorage khi mở file cục bộ, xuất JSON để sao lưu. Đây không phải save toàn bộ bể cá.
- Bể tiếp tục mô phỏng khi đọc Dex. Quét trạng thái mỗi 0.5 giây mô phỏng, giao diện và lưu mỗi 1.2 giây thực, không dùng RNG hoặc API. Không thêm hoặc thay thế sprite; không thay đổi công thức AI/chiến đấu. Boss LIVE không được tính vào nghiên cứu loài.

## Kiểm thử
- `node --check` trên toàn bộ file JS.
- `node tests/species_ai_smoke.cjs`: kiểm tra hồi quy AI cũ trên 4 map và mức 65 sinh vật/trứng.
- `node tests/abyssdex_smoke.cjs`: kiểm tra 26 hồ sơ, định nghĩa 89 mốc, phát hiện tự động, không mở khóa ngay khi spawn, ghi nhận không trùng, sinh sản/nở trứng F5 và cha mẹ, save/restore, dựng HTML hai loại hồ sơ, xóa bể giữ tiến trình, chạy mô phỏng. DOM/Spine giả lập, không cần package.
- Chromium của môi trường kiểm thử chặn điều hướng file:/// và localhost. Chưa kiểm tra được hình ảnh thực, WebGL, FPS hoặc TikFinity. Cần mở game trực tiếp trên máy để xác nhận.
