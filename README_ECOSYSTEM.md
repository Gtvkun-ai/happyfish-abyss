# Living Ecosystem · bản (9) nâng cấp

Mở `game.html` hoặc `index.html` như trước. Không cần tải asset hoặc thư viện mới. Trong sidebar Nhật ký, bấm **Biên niên sử đại dương**; chọn cá bằng Soi cá để xem **Đời sống dài hạn** và lịch sử cá thể.

## Sáu cơ chế
- Quan hệ liên loài: 4 loại quan hệ (bác sĩ, dọn đáy, bảo hộ, đàn hỗn hợp). Tiếp xúc an toàn hoặc chữa trị làm tăng điểm; tấn công phá quan hệ. Cá thân thiết có thể bơi cùng nhau và chiến binh thích hợp có thể bảo hộ bạn đang gặp nguy hiểm. Kẻ săn mồi vẫn săn mồi.
- Nơi ở: cá tier 2+ chọn khu vực phù hợp với loài, ôxy, địa hình, mật độ và ký ức nguy hiểm. Nhà cũ không an toàn lâu ngày hoặc mất địa hình có thể thúc đẩy chuyển nhà. Cộng đồng được ghi nhận khi tối thiểu ba cư dân, hai loài, cùng sống gần một điểm trong ba lần quét liên tiếp.
- Ngủ nghỉ: giờ nghỉ lệch theo cá thể, phân biệt loài ngày và đêm; đi về nhà rồi nghỉ. Đói, đe dọa, bệnh, bảo vệ trứng, Raid và những nhu cầu cấp thiết vẫn ưu tiên. Không áp lịch ngủ chung cho ốc, tép và cá sinh sản cuồng loạn.
- Ký ức: tier 3+ lưu vùng nguy hiểm đến 900 giây mô phỏng (suy giảm dần), ảnh hưởng tìm nhà và lựa chọn đường đi. Lịch sử cá thể giữ 14 mốc gần nhất.
- Di truyền: hai gene chịu thiếu O₂ và chịu NH₃ được di truyền với biến thiên giới hạn 80–120%. Gene chịu stress cao giảm sát thương môi trường nhưng có chi phí chuyển hóa nhỏ; không tự tăng theo số thế hệ. Không truyền ký ức mắc phải sang con. Màu sắc vẫn dùng hệ gene/đột biến có sẵn.
- Biên niên sử: giữ tối đa 140 sự kiện có ý nghĩa, bao gồm quan hệ, cộng đồng, chuyển nhà, ký ức, nở/đột biến, mất cá và dòng giống biến mất khỏi bể. Cá bán đi không được tính là cá chết. Nhật ký ngủ/thức ghi riêng cho cá thể.

## Lưu và cân bằng
- Save Sinh Tồn hiện có tương thích: trường mới tùy chọn, cá cũ thiếu gene dùng giá trị trung tính 100%. Dữ liệu mới được lưu chung trong save/JSON cũ; Sandbox và LIVE giữ hành vi lưu riêng như bản gốc (không ghi đè Sinh Tồn).
- Không thay đổi sprite/asset, tiền tệ, bảng giá, điều kiện sức chứa hay luật combat gốc. AI mới quét mỗi 2 giây mô phỏng; quan hệ giới hạn 6 đối tác/cá. Công tắc Đời sống cá tắt hành vi mới, gene sinh học vẫn có hiệu lực.
- Chưa mô phỏng lai khác loài, ký sinh mới hoặc tiến hóa hình thái/sprite. Chọn lọc là hệ quả của chênh lệch sống sót/sinh sản, không đảm bảo dòng nào tăng gene.

## Kiểm thử
`node tests/ecosystem_smoke.cjs` kiểm tra save cũ, quan hệ, chữa trị, ký ức, lịch nghỉ, gene, nở, nhật ký, tải lại, mô phỏng, đổi map và reset. Các test cũ trong `tests/` vẫn được giữ.
