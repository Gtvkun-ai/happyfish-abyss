# Floating reef / thực vật tầng mặt

Patch cho `happyfish-abyss(20261210-092410).zip`. Giải nén ChangeOnly đè lên thư mục game; không cần fetch hay cài thư viện mới.

- Bèo tấm: 180 xu, 168×112 world units, bảo hộ tối đa 12%.
- Sargassum: 380 xu, 228×182, bảo hộ tối đa 27%, bonus ươm tối đa 22%.
- Mua/thả ngay ở 100 HP. Cây trôi quanh điểm neo theo thời tiết/dòng nước; tán/rễ nhỏ dần theo HP. Cá gặm thực vật hoặc gene ăn tạp và cá ăn tảo phù hợp có thể gặm. Vết cắn tạo mảnh lá và chuyển trạng thái ảnh; mỗi lần gặm tối đa 23 HP. Sau lần cắn đầu tiên cây không tự phục hồi; mất hẳn ở 0 HP. Raid cũng gây hư hại. Không có tự mua lại hay hoàn xu.
- Cây nổi che sáng cục bộ, dùng chung quang hợp, lọc NH3, sức chứa, bảo hộ; Sargassum có thể được cá tầng mặt chọn làm nơi đẻ trứng, trứng đi theo cụm đến khi mất che phủ. Cây nổi và đáy không tranh cùng vị trí xây dựng.
- Một cụm bèo tặng khi tạo/reset bể Survival mới; bể đã lưu không tự thêm quà. Sandbox có thêm hai loại cây và mua miễn phí theo luật cũ.
- Save vẫn là world.kelps, bổ sung reefType/surface/spent. Không đổi version schema, save cũ không có các trường mới vẫn hợp lệ. Thay đổi map giữ cụm, không tái tạo cây đã mất. Cloud dùng snapshot hiện có, chưa thử Supabase trực tiếp. Bản cũ của game không đọc được save chứa reefType mới; nên sao lưu trước khi cài.
- PNG trong terrain/reef được tạo bằng tools/generate_surface_reef.py, không cần chạy generator để chơi.

Kiểm thử: node tests/surface_reef_smoke.cjs, tests/reef_smoke.cjs, tests/surface_smoke.cjs, tests/dynamics_smoke.cjs đã qua. Test reef cũ cập nhật kỳ vọng giá theo defs và cấp ngân sách fixture; giá game không đổi. tests/terrain_smoke.cjs đã lỗi từ bản gốc do kỳ vọng giá đá 25 xu, giá thực tế 45 xu. Chưa kiểm tra trực quan WebGL/mobile, cân bằng lâu dài, hoặc giao dịch cloud thật.
