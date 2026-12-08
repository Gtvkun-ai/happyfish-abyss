# HappyFish Abyss · Tidal Fieldbook UI

Bản giao diện offline mới, xây trên AbyssDex / Species AI. Mở `game.html` sau khi giải nén. Không cần npm, server, CDN hay font bên ngoài.

## Điều khiển
- Giỏ sinh vật và nhật ký mặc định đóng để dành không gian cho bể. Bấm **Thả cá** / **Nhật ký** để mở lại.
- Chọn **Soi cá** rồi click sinh vật để mở hồ sơ cá thể (không tự mở khi đang ở chế độ Ngắm bể hoặc LIVE).
- **Dex**: sổ nghiên cứu dạng sách giấy, danh mục 26 loài, ảnh gốc, bộ lọc và tiến trình cũ.
- **Ngắm bể**: chỉ còn nút thoát chế độ ngắm. Esc cũng thoát.
- **Công cụ**: các thao tác môi trường, đổi map, sự kiện, âm thanh, host vẫn tồn tại.
- **LIVE** giữ cơ chế broadcast và các overlay quà gốc; không đổi code live.

## File thay đổi
- `game.html` – bố trí và nhãn, link skin CSS.
- `aquarium-ui.css` – giao diện bể, giỏ, nhật ký, sổ, responsive.
- `ui/*.svg` – bộ icon vector, huy hiệu, vân giấy, minh họa rong tự thiết kế; không tải tài nguyên bên ngoài.
- `main.js` – mở inspector theo thao tác Soi cá, nhãn nút, thẻ cá dùng button native.
- `abyssdex.js` – cập nhật nhãn nút Dex.

Không thay dữ liệu nghiên cứu localStorage, AI, gen, sự kiện, sprite hay âm thanh. Giải nén CHANGE-ONLY đè lên bản AbyssDex trước đó; nên sao lưu thư mục cũ trước. Bản FULL không cần patch trước đó.

## Kiểm thử và giới hạn
- Species AI / AbyssDex smoke tests: PASS; 26 loài, giới hạn 65, 4 map, lưu tiến trình.
- JavaScript syntax, SVG XML, đường dẫn CSS/script, ID DOM và ZIP: kiểm tra tĩnh.
- Chromium dựng giao diện tĩnh từ HTML/CSS và dữ liệu hồ sơ thật của bài kiểm thử ở 1440×900, 1024×640, 768×900 và 390×844, không tràn ngang. Preview là bố cục tĩnh, không phải ảnh chụp gameplay.
- Môi trường Chromium chặn file:// và điều hướng HTTP giả lập; WebGL trả null, do đó chưa xác nhận render gameplay, FPS, tương tác đầy đủ hay broadcast thực tế. Cần test lại Chrome/Edge trên máy người chơi.
