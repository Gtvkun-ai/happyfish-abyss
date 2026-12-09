# Tides of Civilization · HappyFish Abyss

Nền: Living Ecosystem (bản 9 đã nâng cấp). Mở `index.html` hoặc `game.html`, chọn Sinh Tồn. Nút **Văn minh** nằm cạnh Chợ Bán Cá. Không cần tải thêm asset. Nếu file:// không chạy được, chạy `python -m http.server 8000` và mở `http://localhost:8000/`.

## Nội dung
- Thị trường: 36 loài với hệ số cung/cầu ngoài bể, thay đổi theo mùa 6 ngày và đợt 3 ngày, thêm nhu cầu từ các đơn mở. Khan hiếm không phụ thuộc trực tiếp số cá trong bể. Lượng bán từng loài ảnh hưởng giá trong ngày và chuyển một phần áp lực sang ngày tiếp theo; giá hồi phục dần. Giá thực tế vẫn tính sức khỏe, gen, thế hệ, màu, và các hiệu ứng thị trường cũ. Hệ số mới giới hạn 48–260% trước các yếu tố khác.
- Dòng giống: nhóm theo loài + lineage gốc đã có trong game. Chọn đúng dòng và số lượng bán, giữ 1–3 cá mỗi giới nếu có; giữ cá yêu thích, cá có danh hiệu, Lv.3+ hoặc có ≥2 kill. Dòng chỉ có một giới có thể cần bạn phối từ dòng khác. Bán riêng cá giữ giống vẫn được sau khi xác nhận (trừ cá yêu thích). Cơ chế bán dư toàn bể cũ được chuyển sang quản lý dòng. Không thay đổi luật di truyền.
- NPC & hợp đồng: 14 NPC với nghề nghiệp, nhu cầu riêng; 7 đơn xoay mỗi 3 ngày, giao một lần trước hết hạn, chỉ lấy cá trưởng thành dư đủ chuẩn, quan hệ tăng sau giao dịch; đơn nâng cao yêu cầu quan hệ. Nyx giao dịch ban đêm. NPC dùng ngân sách thưởng cố định của đơn, không phải mô phỏng ví tiền độc lập.
- Lễ hội: 8 hạng mục, mỗi ngày 2 cuộc, luân phiên qua 4 ngày. Phí 65 xu, xếp hạng so với 5 NPC có điểm mô phỏng cố định theo ngày. Top 3 nhận thưởng; cá thắng có danh hiệu, dòng vô địch được ghi nhận và cộng giá bán giới hạn. Hai cuộc chấm toàn bể. Đua cá là chấm điểm tốc độ/gene, chưa có hoạt cảnh đua. Cá dự thi không rời bể.
- Đấu giá: một lô mua và một lượt bán cá quý dư mỗi ngày. NPC đưa giá chốt mô phỏng, người chơi xác nhận giao dịch; không phải đấu giá nhiều vòng thời gian thực. Giao dịch tuân thủ sức chứa, số tiền, khóa Raid và bảo tồn cá giống.
- Sổ thành tích: 80 giải gần nhất, 100 hoạt động gần nhất; danh hiệu cá và dòng được giữ trong save. Dữ liệu mới ở account.civilization, tự lưu trong save Sinh Tồn hiện tại. Các tab có nút Làm mới; dữ liệu tự cập nhật khi đổi ngày, thao tác mua/bán kiểm tra điều kiện thực tế tại thời điểm bấm.

## Kiểm thử và giới hạn
`node tests/civilization_smoke.cjs` kiểm tra save cũ, thị trường, phả hệ, bán, hợp đồng, cuộc thi, đấu giá, khóa Raid, UI HTML trên DOM giả lập, lưu/tải. Các test cũ giữ nguyên. Chưa xác minh WebGL/hiển thị thật vì Chromium trong môi trường phát triển chặn truy cập file. Các mức giá, phí và thưởng là thông số ban đầu cần playtest. Không thêm portrait mới hoặc sửa AI. Sandbox và LIVE không dùng kinh tế mới.
