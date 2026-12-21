# GenaVFX

Bản thử nghiệm 0.1.0-alpha.1 dùng Rust, WebAssembly và Three.js WebGL2. Studio chạy cục bộ với 30 hiệu ứng. Mở `apps/studio/dist/GenaVFX.html` trong Chrome sau khi biên dịch. Chọn hiệu ứng, chỉnh màu, cường độ, số hạt và seed. Kéo để xoay 360°, kéo chuột phải để di chuyển góc nhìn và cuộn để thu phóng. Dùng thanh thời gian để xem từng khung hình. Xuất JSON để giữ bản sao vì trình duyệt chỉ lưu tự động một bản nháp.

Xem [hướng dẫn cài đặt và kiểm thử](README.md) và [giới hạn hiện tại](docs/KNOWN_ISSUES.md).

Xem [hướng dẫn kết xuất đa nền tảng](docs/guides/cross-engine.md) để thử PixiJS, wgpu và xuất ảnh động dạng sprite sheet theo 1, 4, 8 hoặc 16 hướng.

Mở `examples/three-combat/dist/GenaVFX-Combat.html` để thử sáu đòn đánh với hình nhân tập luyện. Nhấn Side để chuyển sang Cinema và xem camera bám theo từng đòn. Nhấn Cinema để trở về góc nhìn ban đầu. Trong Combo, chọn 2–6 để đấu với đối thủ đỏ. Nhân vật xanh tự né, đỡ và phản công. Chọn 1 để trở lại chế độ hình nhân. Bật khiên để thử chặn đòn hoặc chọn Solar Furnace và ba mục tiêu để xem sát thương diện rộng. Xem [hướng dẫn](docs/guides/combat.md).

Mở `apps/studio/dist/GenaVFX-Lab.html` hoặc truy cập [/lab](http://localhost:4285/lab) khi chạy Studio. [Phòng thử nghiệm](docs/guides/laboratory.md) có 20 thành phần và 5 hiệu ứng nhiều lớp. Dùng Save và Load để lưu và mở lại tệp JSON.

Mở `apps/studio/dist/GenaVFX-Scenes.html` hoặc [/scenes](http://localhost:4285/scenes) để xem hai trận đấu phép thuật. Chọn Play hoặc bắt đầu từ một hồi. Chọn Side view để xoay camera tự do, Cinematic để xem theo góc máy dựng sẵn. Export lưu khung hình hiện tại dưới dạng PNG.

Nhấn logo GenaVFX trong VFX, Scenes hoặc Lab để mở bảng chọn bốn chế độ. Dùng Effects để lọc hiệu ứng, Tune để chỉnh thông số và Grid để bật hoặc tắt lưới. Lưu bản phối trong Lab trước khi chuyển chế độ. Giữ nguyên cấu trúc thư mục khi dùng các liên kết giữa bốn tệp HTML ngoại tuyến.
