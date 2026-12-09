# HappyFish Abyss — Living Seasons & Dynamic Micro-Zones

## Cài đặt
Giải nén ZIP đầy đủ vào thư mục riêng và mở index.html (hoặc chạy bằng web server như phiên bản gốc). ZIP patch chỉ chứa file thêm/sửa; giải nén đè vào đúng bản happyfish-abyss(20261209-120937).zip. Sao lưu thư mục và save trước khi cập nhật. Không cần cài thư viện mới.

## Gameplay
- Bốn mùa, 4 ngày game/mùa, lặp sau 16 ngày. Ngày Survival hiện là 360 giây theo lịch Tides; hệ số mùa chuyển mềm trong 0,35 ngày. Ngày 3 có dự báo trong nhật ký, ngày 4 HUD báo mùa ngày mai.
- Xuân: ấp ×1,35, tốc độ sinh trưởng rạn ×1,4, xác suất đột biến cơ sở 25% → 31,25% (tăng tương đối 25%). Hè: +1,4°C, phân hủy ×1,35, ánh sáng mạnh. Thu: hệ số dòng ×1,25, giá cá trưởng thành ít dư cung tối đa +20%. Đông: -1,25°C, ánh sáng ×0,78, thức ăn vi mô ×0,8, phân hủy chậm; giá cá trưởng thành ít dư cung tối đa +30%. Các mức giá giảm dần theo lượng bán của loài và tổng lượng bán; không thay giá mua.
- Ba dải môi trường dịch chuyển liên tục bằng lịch game: vùng ấm, mạch lạnh, hải lưu. Địa hình cũ không dịch chuyển. Tối đa hai túi nước tù xuất hiện nếu có cụm chất thải/xác cá đang phân hủy. Làm sạch nguồn chất thải thì vùng biến mất. Các trường cục bộ được cập nhật khoảng 0,6 giây game/lần.
- AI tận dụng các mục tiêu tìm mát/giàu O₂ hiện có; cá tránh vùng NH₃ cao khi tìm được nơi tốt hơn. Rạn và trứng lấy mẫu nước tại vị trí của chúng. Trứng không có rạn/hang che có thể trôi nhẹ theo dòng, không bị phá hủy trực tiếp vì dòng chảy. Môi trường mới không thêm nút điều khiển hay thiên tai/Boss mới.
- Sandbox/LIVE không nhận hệ số gameplay mùa hoặc phạt cục bộ mới; hiệu ứng hình ảnh vẫn theo lịch ngày. Các hệ thống nguy hiểm vốn có không bị sửa thành sandbox an toàn tuyệt đối.
- 7 asset SVG tự tạo trong terrain/seasons/ (nắng, lạnh, luồng nước, nước tù, cánh hoa, lá, tinh thể) được vẽ vào lớp nền canvas. Tắt atmosphere để ẩn hiệu ứng. Không đổi nền gốc, cá Spine hay audio.

## Kỹ thuật và kiểm thử
seasons.js là module mới; không đổi schema save. Vùng động được tái tạo từ lịch game và chất thải hiện có. Giá trị cân bằng là thông số đề xuất, chưa playtest dài hạn. `node tests/seasons_smoke.cjs` kiểm tra chu kỳ, chuyển mùa, vùng lạnh, ô nhiễm, làm sạch, giá bán, mô phỏng bốn mùa, save/reload, Sandbox. 8/10 bộ smoke test cũ qua; hai bộ reef/terrain lỗi assertion giá mua (cũng lỗi y hệt trên ZIP gốc, không sửa giá ngoài phạm vi). Không xác nhận visual qua browser vì môi trường chặn localhost.
