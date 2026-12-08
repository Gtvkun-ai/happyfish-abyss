# HappyFish Abyss — Living Terrain

Bản cập nhật dựa trên happyfish-abyss(6).zip. Giải nén PATCH đè lên bản (6), hoặc giải nén FULL vào thư mục mới rồi mở index.html. Nên xuất save JSON trước khi cập nhật; bản mới vẫn đọc save kinh tế version 1. Khi chuyển save từ bản cũ, game tạo hai hang khởi đầu và thử sắp xếp lại rạn theo địa hình mới. Save mới lưu ID, loại, tọa độ chuẩn hóa, sinh khối bám đá, độ bền, cấp gia cố và chủ hang.

## Chơi
- Mở Địa hình sống. Chọn Đặt rồi chạm vị trí ngang trên bể; hình xem trước được chiếu xuống đáy. Xanh hợp lệ, đỏ chồng lấn. Esc hoặc Hủy đặt để hủy. Tự đặt tìm khoảng trống gần camera.
- Trong Rạn sống, Chọn vị trí dùng cùng quy tắc; nút Trồng cũ vẫn tự tìm chỗ.
- Xem, Dời, Sửa, Gia cố, Dọn trong danh sách. Dời tốn 12% giá gốc, sửa tốn theo phần độ bền mất, gia cố tối đa Lv.3; dọn không hoàn tiền. Survival trả xu, Sandbox/LIVE miễn phí. Không xây/dời/sửa/gia cố/dọn trong sự kiện. Hang và đá mới tối đa 10 cụm, tổng chiều rộng tối đa 48% đáy, có khoảng cách tối thiểu và tránh rạn/ghềnh đá.
- 4 hang: khe 80 xu (4 chỗ, 100 HP), tự nhiên 180 (8, 250), san hô 350 (12, 350), vực sâu 550 (16, 600); ghềnh 65 (160 HP), đá nhỏ 25 (80 HP). Sức chứa tính theo bán kính cá, hao mòn làm giảm sức chứa; gia cố tăng HP và sức chứa. Đá thường không có chức năng trú.
- AI phân chỗ trú theo kích thước, mức khẩn cấp và HP. Hang không còn bảo đảm bất tử. Raid gây hao mòn theo thời gian và thêm thiệt hại khi thất bại; bão làm suy yếu công trình. Hang sập thành đá vụn, không còn chỗ trú; sửa để mở lại.
- Rêu và sinh vật bám đá tăng dần trong nước tốt, giảm khi ô nhiễm; không làm đá tự lớn. 5 trạng thái ảnh: bare, moss, mature, cracked, ruin. Canvas có rung nhẹ lúc raid, rong đung đưa, bụi khi cá vào hang và đá vụn khi sập; cấp gia cố có vệt sáng. 30 PNG nguyên bản phong cách low-poly được tạo bằng tools/generate_terrain.py (Pillow). Không cần internet. Không có Spine mới.
- Khi đổi map, giữ địa hình đã mua và bỏ ghềnh cố định nào xung đột với địa hình/rạn đã đặt; không tặng hang mới. Rạn cố gắng giữ vị trí hoặc tìm khoảng trống. Các ghềnh và bờ cố định khác của map vẫn tồn tại.
- Host LIVE (H) có menu xây địa hình và giả lập `!hang` (khe nhỏ), `!da` (đá nhỏ), `!suahang` (sửa cấu trúc hỏng nặng nhất). 12 giây mỗi người, 5 giây toàn bể cho lệnh địa hình. Các lệnh bị chặn trong sự kiện, không liên quan tiền thật. Sandbox và LIVE giữ cách lưu/reset cũ, không ghi đè save Survival.

## Kiểm thử
Chạy `node tests/terrain_smoke.cjs` và sáu smoke test cũ. Test mới dùng VM với DOM/Spine giả lập, kiểm tra mua, chồng lấn, tải save, giới hạn diện tích, sức chứa, sát thương, sửa, tăng trưởng, đổi map, mô phỏng và cầu nối chat LIVE. Kiểm thử trình duyệt thật không hoàn tất vì Chromium trả ERR_BLOCKED_BY_ADMINISTRATOR khi mở file HTML. Chưa benchmark FPS hoặc playtest độ khó dài hạn. Giá và thông số là cân bằng thử nghiệm.
