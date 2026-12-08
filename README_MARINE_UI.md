# HappyFish Abyss — Marine UI

Bản vá dựa trên Soft Ocean UI (được tạo từ happyfish-abyss(2).zip).

- Thay toàn bộ stylesheet Tidal/Soft Ocean cho HUD và AbyssDex, không chồng một lớp skin khác.
- HUD mỏng, thanh công cụ dọc desktop; chuyển sang hàng ngang gọn khi màn hình nhỏ hoặc khi dock làm giảm chiều cao.
- Inspector tông biển tối, chữ sáng trung tính, biểu đồ giữ nguyên màu theo chức năng.
- AbyssDex dạng danh mục và hồ sơ liên tục; không dùng khung nền ảnh kéo giãn.
- 10 SVG biểu tượng nhỏ; giữ nguyên sprite, bản đồ, hiệu ứng, AI, dữ liệu Dex, các sự kiện và file TikTok LIVE.
- Tệp main.js chỉ chỉnh cách hiển thị chữ Inspector và nhãn hai nút bật/tắt panel.

Cài đặt CHANGE-ONLY: giải nén đè vào thư mục của bản Soft Ocean UI hoặc happyfish-abyss(2).zip. Sao lưu nếu đã tự sửa main.js hoặc game.html. Mở game.html; nếu dùng web hosting, tải lại trang bằng Ctrl+F5. FULL: giải nén ra thư mục mới và mở game.html.

Kiểm thử: Node syntax; Species AI và AbyssDex smoke test; kiểm tra ID và đường dẫn asset; Chromium dựng HTML/CSS với dữ liệu hồ sơ và sprite thật ở 1440x900, 1280x720, 1024x650, 844x390, 390x844, 360x640. Ảnh preview là bố cục tĩnh, không phải screenshot gameplay WebGL. Chưa kiểm thử hiệu năng FPS và LIVE thực tế.
