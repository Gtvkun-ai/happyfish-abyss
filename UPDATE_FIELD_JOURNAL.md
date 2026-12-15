# HappyFish Abyss • Sổ khám phá
Bản cập nhật dựa trên commit `538d213`.

## Cài và chơi
- Sao lưu save trước khi thử. Giải nén bản **change-only** đè đúng thư mục repo, không thay thế cả thư mục game. Hoặc dùng `git apply --check HappyFish-Abyss-Field-Journal.patch` rồi `git apply HappyFish-Abyss-Field-Journal.patch` nếu bạn chọn áp dụng bằng Git. Không áp dụng cả ZIP và patch.
- Mở lại `game.html` trong Chrome/Edge. Trong game, chọn **Nhật ký → Biên niên sử đại dương → Sổ khám phá**. Tùy chọn máy yếu: thêm `?gfx=eco` vào URL (hoặc `&gfx=eco` nếu đã có tham số). Bỏ tham số để về độ nét cũ.
- Sổ giữ bốn kỷ niệm đầu tiên: có cá nở, hai loài kết bạn, hình thành cộng đồng, và dòng cá đạt F3. Các mốc không hết hạn và không chi xu. Survival giữ mốc trong save hiện có; Sandbox chỉ giữ trong phiên chơi. Save cũ tận dụng nhật ký và lịch sử dòng còn giữ được. Không tăng phiên bản save hay thêm tài nguyên tải từ CDN.
- Ngày Survival 1–2, đòn rút lui khi thua boss không kết liễu cá hoặc thêm hiệu ứng sát thương kéo dài. Cú đánh vẫn có thể làm cá yếu; bể vẫn chịu hậu quả kinh tế/môi trường và các nguồn nguy hiểm khác. Từ ngày 3, áp dụng luật cũ. Mở rương chìm không còn vô tình tăng oxy ở bể đã cạn oxy.
- Renderer không cập nhật ma trận xương cho cá ngoài khung, giảm các lượt vẽ ngoài khung và vẽ minimap tối đa 15 lần/giây. Chế độ Eco giảm độ phân giải canvas, không giảm tốc độ mô phỏng. Ảnh banner được sinh riêng, WebP khoảng 24 KB; không đổi sprite cá hiện tại.

## Vì sao chọn hướng này
[Stardew Valley 1.6](https://www.stardewvalley.net/stardew-valley-1-6-update-full-changelog/) cho bể cá trong Community Center hiện thành bể thật sau khi hoàn tất. Điều đáng mượn là **để người chơi nhìn thấy thành quả mình tạo ra**, không phải bê nguyên hệ thống giao cá. HappyFish vốn có cá kết bạn, định cư, sinh sản và dòng dõi, nhưng nhật ký cuộn trôi. Bản này ghim lại chuyện đầu tiên đủ lâu để có lý do chăm đúng bể ấy.

## Bản tiếp theo, nếu người chơi dùng Sổ
1. **Góc trưng bày của bể**: chọn một kỷ niệm hoặc dòng cá để ghim thành thẻ trong màn Ngắm bể. Mốc F3 mở một skin bảng trưng bày, không tăng tiền hay sức mạnh. Nếu cần asset, ưu tiên một icon huy hiệu/rạn san hô theo phong cách của bạn hơn là vẽ thêm cá.
2. **Nhờ vả từ NPC**: một yêu cầu nhẹ mỗi lần, thí dụ NPC xin hỗ trợ cứu bể đang thiếu loài dọn đáy. Dùng loài và quan hệ NPC đã có; thưởng lại bằng trang trí hoặc giúp đỡ, không tạo thêm một shop hay reset theo ngày thật.
3. **Thử với 3–5 người**: xem họ có tự tìm được Sổ, hiểu lý do mốc mở và kể lại được một chuyện đáng nhớ. Nếu họ không kể về cá, sửa cách hiện mốc trước khi thêm map/loài. Với hiệu năng, so cùng một bể 40 và 60 cá, camera/độ nét giống nhau, cả lúc bình yên lẫn có hiệu ứng; theo dõi frame chậm chứ không chỉ FPS trung bình.

## Chạy test
```sh
node --test tests/field_journal.test.cjs tests/retreat-balance.test.cjs
node tests/render_perf_smoke.cjs
node tests/ecosystem_smoke.cjs
```

### Kiểm thử trên Chromium
Mở trực tiếp `file:///…/game.html` với mạng bị chặn, chạy Sandbox 60 cá và kiểm tra Sổ cùng chế độ Eco. Đã kiểm tra hộp thoại ở chiều rộng 1150 và 375 px. Trong một lượt so 120 frame ở mỗi bản trên Chromium headless (kết xuất phần mềm), số lần cập nhật bộ xương giảm từ 7.233 xuống 3.862; p95 khoảng cách giữa các frame giảm từ 250 ms xuống 183 ms. Hướng cải thiện đã thấy trong môi trường thử này; không dùng số đó để dự đoán FPS trên máy thật. Chưa kiểm tra máy Windows/GPU của bạn hoặc triển khai GitHub Pages.
