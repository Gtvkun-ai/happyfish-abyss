# HappyFish Abyss – Living Tank (economy v1)

Mở `index.html` hoặc `game.html` để chơi offline. Không có bước cài đặt hay server bắt buộc. Nếu trình duyệt chặn lưu localStorage trên file://, dùng Xuất/Nhập bể JSON hoặc chạy một máy chủ tĩnh (ví dụ `python -m http.server 8000` trong thư mục dự án rồi mở localhost:8000). Không mở nhiều tab bể kinh tế cùng lúc vì chúng dùng chung một save theo origin.

## Chơi
- Bể đầu tiên: 1.500 xu + 6 sinh vật (ốc, tép và 2 cặp cá đàn). Mở **Mua cá**, chọn nhóm, số lượng, click loài. Tất cả 36 loài có bán từ đầu; giá đổi theo ngày mô phỏng, không có nghiên cứu hay mở khóa.
- **Soi cá**, click cá, mở nhật ký/cá thể nếu đang ẩn, bấm **Bán cá này**. Giá phụ thuộc loài, cấp, kích thước trưởng thành, sức khỏe, gen, màu và thế hệ. Cá bán không tính là cá chết. Không bán trong Raid.
- Cám 5, thịt 12, nước 25, thuốc 35, rong 65, mưa bọ 20, đổi bản đồ 100 xu. Máy sục tiêu 8 xu/30 giây mô phỏng khi có cá. Thiếu tiền không tạo nợ; máy sục sẽ ngừng nếu không trả được.
- Tải sinh học: cá săn mồi 2,8 đơn vị; chiến binh 1,8; tầng đáy 1,2; cá đàn/cộng sinh 0,8, điều chỉnh theo kích thước. Sức chứa phụ thuộc lọc sinh học, rong và máy sục; giới hạn kỹ thuật 100 cá + trứng. Trứng đã có chỗ được phép nở dù bể quá tải. Quá tải do môi trường suy giảm không tự xóa cá.
- Boss đầu tiên sau 180 giây mô phỏng (tốc độ 5x = khoảng 36 giây thực nếu không lag). Hiện tên/thời gian chuẩn bị. Boss thắng thưởng theo HP; thất bại gây hành quyết theo tỷ lệ HP Boss còn lại và sát thương bổ sung lên cá phơi mình. Cá núp hang có cơ hội sống. Hỗ trợ trả phí 25 xu mỗi 7 giây mô phỏng. Không có đảm bảo sẽ thắng hoặc giữ lại cá. Cứu trợ chỉ khi bể không còn cá/trứng, không có sự kiện và tiền dưới 200 xu; đưa vốn lên 250 xu.
- Tài chính: tự lưu mỗi 5 giây thực và khi thoát trang; lưu tay, xuất/nhập JSON. Lưu cá, UID, cấp, EXP, DNA, quan hệ, phả hệ, ký ức AI, trứng, môi trường, thức ăn, rong, thời gian, ví và Raid đang diễn ra. Đóng trang không tiến thời gian. Hoạt ảnh/hiệu ứng thoáng qua được tái dựng chứ không lưu GPU. AbyssDex vẫn là sổ ghi nhận độc lập, không liên quan đến mở khóa.
- Sandbox cũ: `game.html?mode=sandbox`, mở từ Tài chính; LIVE: `game.html?live=1`, mở tab riêng. Không ghi đè save kinh tế. Chế độ thường ẩn các nút tạo/dừng event và preset miễn phí để giữ rủi ro.

## Kiểm thử
`node tests/species_ai_smoke.cjs`, `node tests/abyssdex_smoke.cjs`, `node tests/economy_smoke.cjs`.
Đã kiểm tra logic trên VM Node với DOM/WebGL giả lập, không thay thế kiểm thử trình duyệt. Chromium ở môi trường phát triển bị chặn điều hướng, do đó chưa xác minh layout thật, WebGL thật hoặc FPS mobile. Các mức giá và độ khó Raid là thông số v1, cần playtest để cân bằng. Chưa tối ưu bundle base64 hoặc refactor toàn bộ kiến trúc.
