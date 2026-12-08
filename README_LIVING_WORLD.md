# HappyFish Abyss · Living World

Bản nâng cấp trực tiếp từ Living Tank. Không thêm nghiên cứu, level mở khóa loài hay nhiệm vụ bắt buộc. 36 loài cơ bản vẫn mua được bất kỳ lúc nào nếu đủ tiền và sức chứa. Sandbox/LIVE giữ nguyên luật cũ; cơ chế mới chỉ hoạt động trong chế độ kinh tế.

## Cách cài
- PATCH: giải nén đè vào đúng thư mục bản **Living Tank** đang dùng (game.html, economy.js, ... cùng cấp). Giữ nguyên tài nguyên cũ. Không xóa localStorage. Khuyến khích xuất JSON trước khi cập nhật.
- FULL: giải nén và mở index.html. Nếu chuyển thư mục/địa chỉ trang, localStorage có thể khác: dùng xuất/nhập JSON từ bản cũ.
- Save vẫn version 1; tự bổ sung dữ liệu chợ/quan hệ khi cần. Không tiến thời gian khi đóng trang.

## Gameplay
### Chợ sống
- Giá mua và bán phản ứng theo số lượng mua/bán ròng từng loài trong ngày mô phỏng. Giá bán có thể giảm tối đa 60%; giá mua hệ số 0.55–1.25 trước dao động giá theo ngày. Dư cung đặt lại mỗi ngày (72 giây mô phỏng).
- Nút **Chợ hiếm**: một cá thể màu hiếm mỗi ngày, tốc độ gen tối thiểu 118%, miễn dịch tối thiểu 135%, giới tính hiển thị, giá khoảng 2.65 lần giá cơ sở loài. Không giới hạn khả năng mua cá thường. Mỗi ngày thương nhân chọn một màu thu mua +60% hoặc loài +25% (không cộng dồn).
- Giá, số lượng giao dịch, hàng hiếm đã mua được lưu cùng bể.

### AI xã hội
- Mỗi cá thể có quan hệ tin tưởng và thù địch riêng (tối đa 8 quan hệ mỗi loại sau mỗi lượt quét), ghi nhớ người từng gây thương tích; mất bạn hoặc cá cùng dòng làm tăng ký ức nguy hiểm. Cá ôn hòa, đủ no, ở gần nhau xây dựng lòng tin. Cá chiến binh ôn hòa có thể bảo vệ đồng đội đã tin tưởng. Cá đàn bầu thủ lĩnh cục bộ theo cấp, HP, số Raid sống sót và gen dũng cảm.
- Gen dũng cảm mới di truyền từ bố mẹ, ảnh hưởng ngưỡng rút khỏi Raid và khoảng lùi khi Boss tụ lực. Sống sót Raid tăng khả năng né/kháng sát thương và gây sát thương nhẹ, kể cả thất bại nếu còn sống. Quan hệ, kinh nghiệm và gen được lưu cùng cá.
- Soi cá để xem bạn, thù, thủ lĩnh, số Raid và tổn thất. Vòng sáng nhẹ biểu thị cá bác sĩ/sứa, cá bảo vệ trứng, cảnh giới và tank. AI ưu tiên sinh tồn như trước.

### Raid chiến thuật
Cảnh báo ở góc phải hiển thị cơ chế và cách khắc chế Boss kế tiếp/đang diễn ra.
- Cá Mập: cá chảy máu chịu thêm 20% damage.
- Kraken: mật độ cá trong 190 px tăng sát thương nhận tối đa 55%; cảnh giới giảm phần tăng, cá tham chiến phân tán khi hồi đòn.
- Đèn Lồng: sát thương giảm còn 65% với cá thiếu sonar/mắt xuyên tối; có đồng minh cảnh giới gần đó còn 90%.
- Phán Quan: Lv.4/Lv.5 chịu thêm 20%/40% damage.
- Naga: nước bẩn tăng sát thương; miễn dịch và đồng minh chữa trị/giải độc giảm sát thương.
- Phù Thủy: chỉ một nhóm chiến đấu gây 72% damage; phối hợp chiến binh + săn mồi gây 112%.
- Hắc Long: 9 giây một lần gây 26 HP lên trứng, còn 7 nếu có bố mẹ biết giữ ổ hoặc cá chăm trứng ở gần.
- Dịch Nấm: nước bẩn và bể đông tăng sát thương; cá ăn rong/tảo, chích tê gây thêm 40% damage.
- Mimic: chiến binh/cá giáp gây thêm 20% damage.
- Hậu quả thua nặng và phần thưởng thắng từ Living Tank vẫn giữ. Không sửa các đòn hành quyết để tránh vô hiệu hóa rủi ro.

### Bản đồ
- Hang sâu: +4 sức chứa, cá trú hang giảm thêm 30% damage Raid, phù du mọc chậm 15%.
- Bờ suối thác: cá có Khiên Dòng Chảy hao thức ăn ít hơn 18%, giữ hiệu ứng O2 cũ.
- Rừng rong: +6 sức chứa, ấp nhanh 25%, cá đàn hồi sinh sản nhanh 15%, phù du +40%, lọc nước +12%.
- Đầm lợ: ấp nhanh 12%, cá tầng đáy ít hao thức ăn 18%, khả năng lọc nước -22%.

## Tối ưu
- audio_bundle.js (~7.14 MB chưa nén) nạp bằng script khi có tương tác đầu tiên; decode theo nhóm tối đa 6 file. Offline file:// vẫn dùng script tương đối (chưa xác minh browser thực tế).
- Cache sprite trứng, ánh hang, ánh Boss; bỏ vẽ Spine cá nằm ngoài khung nhìn với biên rộng; không cắt mô phỏng AI ngoài màn hình.
- Chưa chuyển bundle cá/event base64 sang asset rời, chưa benchmark RAM/FPS thật.

## Test
`node tests/species_ai_smoke.cjs`
`node tests/abyssdex_smoke.cjs`
`node tests/economy_smoke.cjs`
`node tests/living_world_smoke.cjs`

Tất cả PASS trên VM Node giả lập canvas/Spine/DOM. Test mới xác nhận save cũ thiếu dữ liệu xã hội, dữ liệu chợ hiếm, gene, AI, Raid, ấp và mô phỏng. Chromium thực tế bị chính sách môi trường chặn điều hướng (ERR_BLOCKED_BY_ADMINISTRATOR), nên UI/audio/FPS mobile và độ cân bằng qua nhiều giờ chơi chưa xác minh. Các hệ số kinh tế/Raid là thiết kế thử nghiệm, cần playtest. Không thêm map, loài hoặc asset đồ họa mới; tận dụng 4 map/36 loài cũ.
