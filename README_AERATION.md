# HappyFish Abyss — Aeration Overhaul

Mở `Nâng cấp` → `Hệ thống hô hấp` trong Sinh tồn, hoặc `Công cụ` → `Thiết bị O₂` trong Sandbox. Sandbox thử tự do 8 loại. Trong Sinh tồn, mua theo thứ tự, mỗi lần trang bị một loại, đổi lại miễn phí. Đá sủi giữ tổng công suất cũ: O₂ nền 1.05/s + 1.6/s từ thiết bị. Giá và chi phí vận hành là thông số cân bằng ban đầu. Không thay đổi cá hỗ trợ cũ.

- Sprite PNG alpha chỉ có thân thiết bị, 8 file trong `ui/aeration/`; bong bóng chạy theo thời gian mô phỏng, phát từ từng đầu sủi. Đá sủi vẫn dùng 2 đầu sủi cũ; các thiết bị khác đặt giữa bể.
- Máy tuần hoàn tác động cám, chất thải đáy, và trường dòng chảy AI. Núi lửa nhịp 4s mạnh/4s yếu. Trai, tinh thể, cây và trái tim miễn phí vận hành và miễn kẹt máy.
- Tinh thể +3–8 O₂/s; cây +5–10 O₂/s theo tổng quang hợp của rạn.
- Sau khi sở hữu cây, mỗi thắng raid boss (không tính jackpot kho báu) có 12% rơi Trái Tim, đảm bảo ở lần thắng thứ 8. Trái Tim +6 O₂/s, khi O₂ dưới 25 hồi thêm 35 điểm, hồi chiêu 90s.
- Save cũ tự nhận đá sủi cấp 1, các thông số tài chính và cá giữ nguyên. Dữ liệu oxy mới nằm trong `account.aeration`.
- Chạy `node tests/aeration_smoke.cjs` để kiểm tra progression, công suất, phí, jam, dòng nước, boss reward và save/load.

Patch: giải nén đè vào thư mục gốc cùng phiên bản `happyfish-abyss(20261210-040130)`. Nên sao lưu project và export JSON save trước khi cập nhật.
