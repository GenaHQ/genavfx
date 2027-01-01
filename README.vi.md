<p align="center"><img src="docs/media/logo.webp" alt="GenaVFX" width="220"></p>

# GenaVFX

**Create Once. Render Anywhere.** · 0.1.0-alpha.1 · [English](README.md) · [简体中文](README.zh.md) · [Demo trực tuyến](https://vfx.quickplaynow.com/)

GenaVFX là runtime tạo hiệu ứng hình ảnh (VFX) theo thủ tục, chạy cục bộ, kèm Studio để duyệt và tinh chỉnh hiệu ứng. Ba mươi preset gốc cùng chạy qua một phần mô phỏng viết bằng Rust và biên dịch sang WebAssembly. Phần mô phỏng chỉ xuất ra các gói dữ liệu số (packet), nên cùng một hiệu ứng có thể phát trong Three.js, PixiJS và bản thử nghiệm wgpu native kết xuất ngoài màn hình, hoặc xuất thành sprite sheet nền trong suốt. Mọi thứ chạy trên máy của bạn, không cần dịch vụ hay tài khoản và không gửi dữ liệu sử dụng. Đây là phần mềm trước phát hành. Các package SDK đã có [trên npm](https://www.npmjs.com/~genavfx) dưới dạng bản alpha.

<p align="center"><img src="docs/media/showcase-hero.webp" alt="Bốn tuyệt kỹ triệu hồi trong chế độ Scenes: một con rồng lửa bay ngang sân đền về phía một nhân vật mặc giáp, một con phượng hoàng lao xuống từ cột lửa, một con chim lớn bổ xuống giữa mặt trời và mặt trăng phía trên vòng đá khắc rune, và một con hổ trắng nhảy qua người tung chiêu" width="100%"></p>

## Hiệu ứng khi chuyển động

Mọi clip ở đây đều được quay từ các ứng dụng và ví dụ trong repository này.

### Tuyệt kỹ triệu hồi

33 tuyệt kỹ triệu hồi một hình khối được tạo hình bằng mã, có xương và shader bề mặt riêng. Hai cảnh Celestial Court và Astral Altar trình diễn 19 tuyệt kỹ trong số đó qua các trận đấu tay đôi, cả hai đấu sĩ đều tung được chúng trong Combat, còn thư viện Effects của Studio phát chúng mà không có đấu sĩ. [Hướng dẫn Combat](docs/guides/combat.md) mô tả đủ 33 tuyệt kỹ.

| Myriad Swords | Black Tortoise | Thunder Suanni |
|:-:|:-:|:-:|
| ![Myriad Swords: các vòng kiếm hiện ra sau lưng người tung chiêu trên sân đền rồi trút xuống mục tiêu](docs/media/showcase-myriad-swords.webp) | ![Black Tortoise: một con rùa xanh có rắn trên mai bước ngang sân đền về phía nhân vật còn lại](docs/media/showcase-black-tortoise.webp) | ![Thunder Suanni: một con sư tử vàng phi qua vòng đá khắc rune dưới trời sao](docs/media/showcase-thunder-suanni.webp) |
| **Divine Willow** | **Six Realms Wheel** | **Heavenly Tribulation** |
| ![Divine Willow: một cây liễu với các nhánh phát sáng vươn lên phía trên mục tiêu](docs/media/showcase-divine-willow.webp) | ![Six Realms Wheel: các thế giới lơ lửng quay trên một bánh xe có xích quanh mục tiêu](docs/media/showcase-six-realms-wheel.webp) | ![Heavenly Tribulation: một cơn bão mở ra phía trên mục tiêu và sét giáng xuống](docs/media/showcase-heavenly-tribulation.webp) |

### Các chế độ

| Studio | [Combat](docs/guides/combat.md) | Survival |
|:-:|:-:|:-:|
| ![Studio: các hình khối triệu hồi lần lượt phát trong khung xem, được chọn từ thư viện hiệu ứng bên dưới](docs/media/showcase-studio.webp) | ![Combat ở chế độ Cinema: một con rồng lửa và một con phượng hoàng lửa chạm nhau giữa hai đấu sĩ](docs/media/showcase-combat.webp) | ![Survival: một nhân vật tung tuyệt kỹ Imperial Dragon giữa bầy quái trong đấu trường, nhìn từ trên xuống](docs/media/showcase-survival.webp) |
| Duyệt và phát 158 hiệu ứng | 59 đòn đánh, combo và Fight Plans chỉnh sửa được | Sáu nhân vật, 47 tuyệt kỹ và sáu đợt quái |

![GenaVFX Studio với hiệu ứng lửa Ember Arc trong khung xem, timeline ngay bên dưới và danh mục hiệu ứng ở dưới cùng](docs/media/studio.jpg)

| Trình chỉnh sửa Lab | Ví dụ Character |
|---|---|
| ![Lab đang chỉnh showcase Celestial Rebirth: thư viện ở bên trái, các vòng phép nhiều lớp và mái vòm phát sáng ở giữa, thuộc tính của layer ở bên phải](docs/media/lab-editor.jpg) | ![Ví dụ Character: một nhân vật 3D đội nón rộng, mặc trang phục nhiều lớp, đẩy tay phải ra trước, hiệu ứng Ember Arc đi theo bàn tay](docs/media/character.jpg) |

![Bảng ảnh năm showcase của Lab, mỗi hàng một showcase, chụp tại 10, 30, 50, 70 và 90 phần trăm timeline: Solar Rupture, Glacial Judgment, Tempest Fang, Astral Singularity và Celestial Rebirth](docs/media/lab-showcases.jpg)

### Ví dụ

Mỗi ví dụ là một ứng dụng nhỏ dành cho một nhóm hiệu ứng. Bảng trong mục **Ứng dụng và ví dụ** cho biết mỗi ví dụ có gì và cách chạy.

| [Skills](docs/guides/skill-effects.md) | [Parcel](docs/guides/parcel.md) | [Temporal](docs/guides/temporal-effects.md) | [Mechanical](docs/guides/mechanical.md) |
|:-:|:-:|:-:|:-:|
| ![Skills: các hiệu ứng chiến đấu nổ ra trong một trận đánh đông đúc trên nền cỏ xanh, nhìn từ trên xuống](docs/media/showcase-skills.webp) | ![Parcel: một chồng kiện hàng bìa các-tông mở ra rồi hóa thành kính](docs/media/showcase-parcel.webp) | ![Temporal: một người lướt dọc đường chạy qua một cổng tròn, kèm vệt tốc độ](docs/media/showcase-temporal.webp) | ![Mechanical: chuỗi hiệu ứng chạy trên một bàn thử](docs/media/showcase-mechanical.webp) |
| **[Attached effects](docs/guides/attached-effects.md)** | **[Planet](docs/guides/planets.md)** | **[Drawing](docs/guides/strokes.md)** | **[Particles](docs/guides/particles.md)** |
| ![Attached effects: luồng phụt bám theo một vòi đang xoay, rồi tia điện nhảy giữa hai điểm di chuyển](docs/media/showcase-attached.webp) | ![Planet: một hành tinh nhỏ có đại dương chuyển động, rồi một thác nước](docs/media/showcase-planet.webp) | ![Drawing: một rune tự vẽ ra bằng nét mực phát sáng, rồi bướm bay dọc theo đường vẽ](docs/media/showcase-drawing.webp) | ![Particles: các preset hạt phát trong một căn phòng nhỏ đang xoay](docs/media/showcase-particles.webp) |

## Dùng thử

Bạn cần [Bun](https://bun.sh) 1.5.0, Node 24 và Chrome. Không cần Rust, vì các tệp WebAssembly tạo sẵn nằm trong repository.

```sh
bun install --frozen-lockfile
bun run dev
```

Truy cập http://localhost:4285 và nhấn Ctrl+C để dừng.

Để có các tệp HTML độc lập, chạy `bun run build`. Mỗi tệp chứa sẵn script, shader, preset và Wasm, mở trực tiếp trong Chrome mà không cần server. Thông tin giấy phép của bên thứ ba được nhúng trong từng tệp và ghi thêm vào một tệp văn bản bên cạnh. Nếu máy chưa cài Cargo khi build, phần thông tin này được đánh dấu là chưa đầy đủ và không được phân phối lại các tệp đó. Xem [thông tin về bên thứ ba](THIRD_PARTY.md).

### Ứng dụng và ví dụ

| Tên | Nội dung | Lệnh khi phát triển | Tệp độc lập sau `bun run build` |
|---|---|---|---|
| Studio | Duyệt và phát 158 hiệu ứng, xuất 125 hiệu ứng trong số đó, tinh chỉnh 30 hiệu ứng nhiều lớp | `bun run dev`, rồi mở [/](http://localhost:4285) | `apps/studio/dist/GenaVFX.html` |
| [Lab](docs/guides/laboratory.md) | Ghép layer từ 20 primitive, có năm showcase | `bun run dev`, rồi mở [/lab](http://localhost:4285/lab) | `apps/studio/dist/GenaVFX-Lab.html` |
| Scenes | Mười cảnh hoạt hình nguyên bản với góc máy dựng sẵn | `bun run dev`, rồi mở [/scenes](http://localhost:4285/scenes) | `apps/studio/dist/GenaVFX-Scenes.html` |
| Survival | Sinh tồn qua sáu đợt quái | `bun run dev`, rồi mở [/survival](http://localhost:4285/survival) | `apps/studio/dist/GenaVFX-Survival.html` |
| [Combat](docs/guides/combat.md) | Đòn đánh, combo và Fight Plans chỉnh sửa được | `bun run dev`, rồi mở [/combat](http://localhost:4285/combat) | `apps/studio/dist/GenaVFX-Combat.html` |
| [Character](docs/guides/character.md) | Gắn hiệu ứng vào xương của mô hình GLB hoặc glTF có rig của bạn, hoặc vào vũ khí trên tay nó | `bun run dev`, rồi mở [/character](http://localhost:4285/character) | `apps/studio/dist/GenaVFX-Character.html` |
| [Particles](docs/guides/particles.md) | Hiệu ứng cho gameplay: phát, tinh chỉnh và sửa 95 preset hạt, rồi xem chúng trong một căn phòng xoay được | `bun run particles` (cổng 4291) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Planet](docs/guides/planets.md) | Đại dương, sông, thác nước, cây đung đưa và mọc lên, mây, quầng sáng, chùm sáng và hạt trên một hành tinh nhỏ, có thanh trượt | `bun run planet` (cổng 4292) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Drawing](docs/guides/strokes.md) | Nét mực vẽ trực tiếp, đầu nét, nét đứt, hiện dần, tan biến, rune, laser, hiệu ứng dọc theo đường vẽ, và [bầy đàn](docs/guides/swarms.md) bướm, cá, đom đóm | `bun run drawing` (cổng 4293) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Attached effects](docs/guides/attached-effects.md) | Hiệu ứng trên bộ phận chuyển động: luồng phụt từ vòi đang xoay, điểm gắn thay được, bụi khi va chạm, vệt bọt khí và tia điện giữa hai điểm di chuyển | `bun run attached` (cổng 4297) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Mechanical](docs/guides/mechanical.md) | Va chạm theo vật liệu, xung chạy dọc đường ống, lò xo, chuông, luồng khí, từ trường, chùm sáng, nước bắn, vệt sóng và vệt chuyển động trên một bàn thử, với chuỗi phát tua và làm chậm được | `bun run mechanical` (cổng 4294) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Temporal](docs/guides/temporal-effects.md) | Vệt tốc độ, dải ruy băng, lướt nhanh, dư ảnh, mảnh đồng hồ, cổng dịch chuyển, mặt đất nứt vỡ, đổi trang phục, bụi chân và không khí quanh một chuyến đi có thể đảo ngược, tua và dịch chuyển | `bun run temporal` (cổng 4296) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Skills](docs/guides/skill-effects.md) | Hiệu ứng chiến đấu nhìn từ trên xuống: nhát chém, vòng sáng, sét, va chạm, lửa, băng, chùm tia, đạn, vùng trên mặt đất, khiên, cảnh báo và hào quang, từng hiệu ứng một hoặc trong một trận đánh đông đúc | `bun run skills` (cổng 4298) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Parcel](docs/guides/parcel.md) | Một chồng kiện hàng các-tông hóa thành kính, rung lắc và mở ra, với mảnh vụn, băng dính, hạt xốp, trái tim và dấu chân thú | `bun run parcel` (cổng 4299) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Weather](docs/guides/weather.md) | Mưa, tuyết, bụi và lá quanh camera, với một căn phòng luôn khô ráo và một ống ngắm, tia sét, và vệt không khí sau vật thể bay nhanh | `bun run weather` (cổng 4300) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Kicks](docs/guides/kick-effects.md) | Mười lăm linh thú và hình khối cho trò chơi với bóng: trâu dung nham, cá chép vàng, bức tường quân bài, đóa sen che khung thành và nhiều hình khác | `bun run kicks` (cổng 4301) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [Events](docs/guides/event-effects.md) | Một nhân vật mang ngòi nổ lướt đi: chuỗi hiệu ứng theo thời gian, sóng xung kích dạng lưới, sprite động từ atlas, dư ảnh của mesh có xương và ngân sách hiệu ứng tự điều chỉnh | `bun run events` (cổng 4302) | Không có. `bun run build-examples` tạo bản build web thông thường |
| [three-minimal](examples/three-minimal/src/main.ts) | Cách tích hợp Three.js ngắn gọn nhất | `bun x vite examples/three-minimal` | Không có. `bun run build-examples` tạo bản build web thông thường |
| [pixi-minimal](examples/pixi-minimal/src/main.ts) | Cách tích hợp PixiJS ngắn gọn nhất | `bun x vite examples/pixi-minimal` | Không có. `bun run build-examples` tạo bản build web thông thường |

Nhấn logo GenaVFX trong bất kỳ chế độ nào để mở bảng chọn chế độ. Các tab chế độ liên kết Lab, VFX (tức Studio), Combat, Scenes, Survival và Character. Khi dùng ngoại tuyến, mỗi tệp HTML chạy độc lập, nhưng hãy để các tệp trong cùng một thư mục để dùng được liên kết giữa chúng.

### Studio

- Dùng **Effects** để tìm hiệu ứng theo tên, tag hoặc danh mục. Hãy thử Ember Arc, Frost Needle hoặc Golden Ascension.
- Mở **Tune** để chỉnh màu, cường độ, số hạt và seed, hoặc thêm instance thứ hai. Cuộn bảng này xuống Performance để xem trực tiếp phân vị thời gian khung hình, chi phí mô phỏng và kết xuất, số instance và bộ nhớ.
- Kéo để xoay 360°, kéo chuột phải để di chuyển góc nhìn và cuộn để thu phóng. Tạm dừng rồi kéo timeline để xem từng khung hình.
- Chọn Auto để chất lượng tự điều chỉnh theo thời gian khung hình.
- Xuất JSON trước khi đổi máy hoặc xóa dữ liệu trình duyệt. Trình duyệt chỉ tự lưu một bản nháp, và cách lưu trữ với tệp mở trực tiếp từ ổ đĩa khác nhau tùy trình duyệt.
- **Grid** bật hoặc tắt lưới nền của khung xem. Lưới không xuất hiện trong ảnh PNG nền trong suốt.

Để mở rộng vùng xem, thu gọn **Library**, **Properties** hoặc dòng thời gian trong Lab. Ở VFX, dùng **Effects** và **Tune** để đóng mở từng bảng. **Detailed metrics** nằm trong Tune. Nút **Tools** ẩn bảng Combat, nút hình máy ảnh phía trên cảnh ẩn các công cụ camera và **Loadout** thu gọn bảng chọn trong Survival. Mở lại bảng vẫn giữ lựa chọn hiện tại.

### Lab

Bấm **New** để bắt đầu một bản phối trống, rồi bấm các mục trong **Library** hoặc kéo chúng vào vùng xem hay timeline. Thư viện có năm showcase làm preset, 20 primitive, từng layer lẻ của các showcase và các bản phối của bạn trong **My FX**. Chọn, di chuyển, xoay và phóng to layer ngay trên vùng xem bằng các công cụ ở góc hoặc phím 1 đến 4. Dùng Save và Load để lưu và mở lại bản phối dưới dạng tệp JSON. My FX chỉ giữ bản phối trong trình duyệt này. Hãy lưu trước khi rời đi, vì Lab không tự lưu. Lưới trong Lab là lưới mặt đất, thay đổi theo camera. Xem [so sánh các showcase và số đo thời gian](docs/performance/visual-quality.md).

### Survival

Chọn một trong sáu nhân vật, một trong 12 đòn tự động và một trong 47 tuyệt kỹ. Nhấn **Begin run**. Di chuyển bằng **WASD**, né bằng **Space**, tung tuyệt kỹ bằng **Q**, tạm dừng bằng **Esc**. Khi lên cấp, chọn một trong ba nâng cấp bằng **1–3** hoặc nhấn vào thẻ. Chiêu tiến hóa ở bậc III. Dọn sạch đợt thứ sáu để thắng. Số nổi màu vàng là sát thương đòn thường, tím là tuyệt kỹ và đỏ là sát thương nhận vào. **Damage dealt** trong trận và trên bảng kết quả chỉ cộng lượng HP thực tế quái mất, không tính phần sát thương vượt quá HP còn lại.

Bản offline nhúng bộ giáp 3D có khớp chuyển động trong `apps/studio/src/astral-guard.glb`. Khi sửa mã tạo model, chạy `node apps/studio/tools/survival-models/bake.mjs` từ thư mục gốc trước khi build lại.

Để cập nhật sáu chân dung nhúng sẵn sau khi thay giáp, chạy `node apps/studio/tools/survival-models/capture-portraits.mjs`.

### Scenes

Thư viện có hai trận đấu phép thuật Vault of Embers và Afterglow, cùng Samurai Duel, Dragon Boss, Floating Islands, Cyber Arena, Frozen Lake, Army Battle, Celestial Court và Astral Altar. Celestial Court diễn ra trên sân đền giữa mây, Astral Altar ở phế tích dưới trời sao. Hai cảnh này trình diễn các tuyệt kỹ triệu hồi. Chọn Play hoặc bắt đầu từ một hồi. Chuyển từ Cinematic sang Side view để xoay camera tự do. Dùng các mũi tên để chuyển cảnh quay. Export lưu khung hình hiện tại dưới dạng PNG. Các mục được gắn sao lưu cục bộ khi trình duyệt cho phép lưu trữ.

### Combat

- **Tập luyện:** thử 59 đòn đánh với hình nhân, gồm 47 tuyệt kỹ trong **Ultimate Skills**. Hãy thử Frost Needle khi bật Shield, rồi Solar Furnace với ba mục tiêu không có khiên. Để xem một trận đấu, mở Fight Plans, tải Crimson Moon rồi chuyển sang Cinema để xem Time Fracture. Cả hai đấu sĩ đều dùng được mọi tuyệt kỹ. 33 tuyệt kỹ [triệu hồi một hình khối 3D](docs/guides/combat.md), từ Imperial Dragon (rồng) và Kun Peng (côn bằng) đến mười tám chiêu chưởng rồng. Nhấn **Side** để chuyển sang **Cinema**, camera sẽ bám theo từng đòn. Nhấn **Cinema** để trở về góc nhìn ban đầu.
- **Combo:** chọn 2–6 để đấu với đối thủ đỏ. Hiệp sĩ xanh tự né, đỡ và phản công. Chọn 1 để trở lại chế độ tập luyện.
- **Elements:** chọn một cặp nguyên tố. Khi đó hai lượt đánh tập luyện kéo dài tổng cộng 8 giây. Đòn trúng để lại một vùng có màu trong 4,5 giây. Nếu một đòn tương thích của bất kỳ bên nào đánh trúng trong vùng đó, phản ứng sẽ được kích hoạt. Chọn **None** để trở lại lượt đánh ban đầu.
- **Fight Plans:** chọn một trong 62 mẫu rồi nhấn **Load**. Thử Solar Nova để xem hai tuyệt kỹ đối đầu. Chọn một tuyệt kỹ trong **Attack**, đặt phản ứng thành **Ultimate Clash** rồi chọn tuyệt kỹ của đối thủ. Crimson Moon có màn phản công bằng Time Fracture. Phoenix Rebirth có phượng hoàng xuất hiện từ người thi triển. Chain Lightning đánh sét vào vùng nước do hiệp sĩ kia tạo ra. Finisher có giao kiếm, dịch chuyển, phá khiên và liên hoàn trên không.
- **Chỉnh sửa kế hoạch:** đặt bên tấn công, đòn đánh, cách di chuyển, nguyên tố và phản ứng của đối thủ cho từng bước. **Add attack** thêm một bước, kéo thả hoặc dùng mũi tên để đổi thứ tự. Đòn đánh ngay sau khi né hoặc đỡ thành công là phản công. Perfect Parry gạt đòn, Block tích thêm vết nứt trên khiên và Shield Break phá khiên. **Cinema Director** chỉnh góc máy, tốc độ, độ rung và độ sâu trường ảnh của từng bước. **Replay** phát lại từ đầu. Các bản lưu có tên nằm trong trình duyệt.

Xem [hướng dẫn Combat](docs/guides/combat.md) để biết các nút điều khiển còn lại và API gắn hiệu ứng.

## Dùng trong dự án của bạn

Các package SDK đã có [trên npm](https://www.npmjs.com/~genavfx) với tag `alpha`. Bạn cần một bundler xử lý được tệp Wasm. Các ví dụ dùng Vite. Với Three.js:

```sh
npm install @genavfx/core@alpha @genavfx/three@alpha three@^0.188.0
npm install --save-dev @types/three
```

Với PixiJS, cài `@genavfx/core@alpha`, `@genavfx/pixi@alpha` và `pixi.js@^8.24.0`. Nếu muốn dùng mã nguồn của repo này thì có hai cách:

- **Ngay trong workspace này**, các package được resolve dưới dạng mã nguồn TypeScript. Cách bắt đầu nhanh nhất là sửa [three-minimal](examples/three-minimal/src/main.ts) hoặc [pixi-minimal](examples/pixi-minimal/src/main.ts). Để tạo ứng dụng mới, thêm một thư mục trong `apps/` có `package.json` khai báo dependency `"@genavfx/core": "workspace:*"` cùng một adapter, rồi chạy `bun install`.
- **Trong một dự án khác, từ mã nguồn**, chạy `bun run build-packages` tại đây. Lệnh này ghi mỗi package thành một thư mục cài đặt được ở `dist/npm/<name>`, gồm ES module, khai báo kiểu và, với core, tệp Wasm. Khai báo dependency theo đường dẫn, ví dụ `"@genavfx/core": "file:../genavfx/dist/npm/core"`, và tự cài peer dependency của adapter (`three` kèm `@types/three`, hoặc `pixi.js`). `@genavfx/recorder` phụ thuộc core và three theo số phiên bản, nên cần thêm mục `overrides` trỏ cả hai về thư mục của chúng. `bun run test-packages` kiểm tra đúng cách dùng này: cài các thư mục đã build vào một dự án nằm ngoài repo, kiểm tra kiểu với các khai báo đi kèm, bundle bằng Vite và render bằng Three.js lẫn PixiJS. Các entry point recorder, combat, Lab và Scenes được kiểm tra kiểu ở đó nhưng chưa chạy trong trình duyệt.

Đây là phần cốt lõi của three-minimal, viết cho scene, camera và renderer bạn đã có sẵn:

```ts
import { createRuntime, presets } from "@genavfx/core"
import { ThreeAdapter } from "@genavfx/three"
import type { Camera, Scene, WebGLRenderer } from "three"

export async function play(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const runtime = await createRuntime()
  const adapter = new ThreeAdapter()
  scene.add(adapter.object)

  const preset = presets.find(({ name }) => name === "Ember Arc")
  if (!preset) throw Error("Ember Arc preset missing")
  const definition = runtime.compileEffect(preset)
  runtime.spawnEffect(definition, [0, 0, 0])
  runtime.releaseEffect(definition)

  let previous = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, now - previous) / 1000
    previous = now
    runtime.updateRuntime(dt)
    // Packet trỏ thẳng vào bộ nhớ Wasm. Dùng xong trước khi gọi lại runtime.
    adapter.update(runtime.getRenderPackets())
    renderer.render(scene, camera)
  })

  return () => {
    renderer.setAnimationLoop(null)
    runtime.disposeRuntime()
    adapter.dispose()
  }
}
```

Nếu chưa có scene riêng, `Preview` từ `@genavfx/three` vẽ cùng các packet đó lên một canvas có kích thước xác định. Dùng `seek` thay cho `updateRuntime` để lấy mẫu tại một thời điểm chính xác. Xem [vòng đời của buffer](docs/architecture/render-packets.md), [chính sách chất lượng](docs/performance/quality.md) và [hướng dẫn PixiJS](docs/guides/cross-engine.md).

### Các package

| Import | Cung cấp | Peer dependency |
|---|---|---|
| `@genavfx/core` | `createRuntime`, runtime, các preset và bản phối của Lab | Không có |
| `@genavfx/three` | `ThreeAdapter`, `Preview`, `AtlasCache` | `three` ^0.188.0 |
| `@genavfx/three/particles` | `ParticleView` cho [hạt trong gameplay](docs/guides/particles.md), `GlowPulse` để làm sáng mesh | `three` ^0.187.0 hoặc ^0.188.0 |
| `@genavfx/three/mount` | `objectMount`, biến một object trong scene thành điểm gắn của [hiệu ứng trên bộ phận chuyển động](docs/guides/attached-effects.md) | `three` ^0.187.0 hoặc ^0.188.0 |
| `@genavfx/three/flow`, `/water`, `/foliage`, `/atmosphere`, `/surface-presets` | [Dải chảy trên bề mặt](docs/guides/surface-flow.md), cùng [nước, cây cối và không khí](docs/guides/planets.md) | `three` ^0.187.0 hoặc ^0.188.0 |
| `@genavfx/three/weather`, `/projectile-wake` | [Thời tiết quanh camera, tia sét, và không khí quanh vật thể bay nhanh](docs/guides/weather.md) | `three` ^0.187.0 hoặc ^0.188.0 |
| `@genavfx/three/stroke`, `/swarm` | [Nét vẽ và đường đi](docs/guides/strokes.md), cùng [bầy đàn](docs/guides/swarms.md) | `three` ^0.187.0 hoặc ^0.188.0 |
| `@genavfx/three/lab` | `LabRenderer` cho bản phối của Lab | `three` ^0.188.0 |
| `@genavfx/three/scenes` | `cue`, `duels` và `createDuelStage` cho các cảnh hoạt hình | `three` ^0.188.0 |
| `@genavfx/pixi` | `PixiAdapter`, `createPreview` cho PixiJS WebGL | `pixi.js` ^8.24.0 |
| `@genavfx/recorder` | `exportSpriteSheet` để xuất sprite sheet PNG nhiều hướng | `three` ^0.188.0 |
| `@genavfx/combat` | Thời điểm đòn đánh, `Combo`, `Attachments` và vệt vũ khí | Không có |

Tài liệu hiệu ứng tuân theo [schema hiệu ứng](packages/schema/effect.schema.json). Tài liệu của Lab tuân theo [schema bản phối](packages/schema/composition.schema.json).

## Kết xuất trên nhiều engine

[Bảng khả năng và hướng dẫn sử dụng](docs/guides/cross-engine.md) trình bày cách tích hợp PixiJS, kết xuất native và các tùy chọn xuất. Sprite sheet hỗ trợ 1, 4, 8 hoặc 16 hướng.

```sh
bun run compare --web-only
bun run test-sheets
bun run export-sheet presets/fire/ember-arc.genavfx.json examples/directional.json output/ember
```

`bun run compare` không kèm cờ sẽ kết xuất thêm bằng wgpu native, cần Rust và một adapter wgpu.

## Build từ mã nguồn

`bun run build` kiểm tra kiểu cho workspace và build Studio, Combat và Character với các tệp WebAssembly đã commit. Bạn chỉ cần Rust cho các việc sau:

- thay đổi phần mô phỏng: `bun run wasm` và mọi lệnh `cargo`;
- chạy renderer native: `cargo run -p genavfx-wgpu` và lệnh `bun run compare` đầy đủ;
- tạo đầy đủ thông tin giấy phép của bên thứ ba khi chạy `bun run build`;
- chạy `node tools/check-workspace.mjs`.

Dùng Rust stable qua rustup cùng một linker native. Tệp toolchain đã khai báo sẵn Wasm target. Để build lại các tệp WebAssembly, cài wasm-bindgen CLI đúng phiên bản một lần, hoặc dùng bản nhị phân 0.2.130 chính thức:

```sh
cargo install wasm-bindgen-cli --version 0.2.130 --locked
bun run wasm
bun run build
```

Chạy `bun run wasm` sau mỗi thay đổi Rust. Lệnh này cũng ghi lại fingerprint của mã nguồn Rust, và `node tools/wasm-stamp.mjs --check` báo lỗi khi các tệp đã commit cũ hơn mã nguồn đó.

Trong workspace Windows ban đầu, toolchain cục bộ ở `.local` không nằm trong Git. Chạy `. ./tools/local-rust.ps1` trong PowerShell để dùng các công cụ đó cho shell hiện tại thay vì cài CLI.

## Kiểm thử

Các bước kiểm tra sau không cần trình duyệt:

```sh
bun run lint
bun run format
bun run test
node tools/wasm-stamp.mjs --check
```

`bun run format` chỉ báo lỗi định dạng, không sửa tệp. Các bài kiểm thử trên trình duyệt dùng Chrome trên máy bạn, còn CI được cấu hình dùng Playwright Chromium. Hãy build trước:

```sh
bun run build
bun run smoke
bun run test-combat
bun run test-lab
bun run test-workspaces
bun run test-character
bun run build-examples
bun run test-examples
bun run build-packages
bun run test-packages
```

Khi thay đổi Rust:

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo doc --workspace --no-deps
```

Đo hiệu năng:

```sh
bun tools/benchmark/runtime.ts
bun run benchmark
bun run benchmark-lab
```

Bài smoke test tự mở và đóng một preview server tại 127.0.0.1 cổng 4286. Ảnh chụp được lưu vào `test-results`. `bun run benchmark` ghi lại GPU thực tế và xuất JSON cùng Markdown vào `test-results/performance`. Xem [chính sách chất lượng và kiểm tra bộ nhớ](docs/performance/quality.md) và [kết quả đo](docs/performance/browser-report.md). [Hướng dẫn đóng góp](CONTRIBUTING.md) liệt kê các bước kiểm tra cần chạy cho từng loại thay đổi.

## Trạng thái và giới hạn

- Đây là bản alpha. Việc kiểm thử cục bộ được thực hiện trên một máy Windows. Workflow Verify đã chạy đạt trên hosted runner Ubuntu, Windows và macOS của GitHub vào ngày 2026-12-22. Workflow Pages đã phát hành trang demo vào ngày 2026-12-22. Workflow Release chưa từng chạy.
- Studio cần WebAssembly và WebGL2. Không có phương án mô phỏng dự phòng bằng JavaScript.
- Adapter PixiJS chỉ hỗ trợ WebGL và vẽ góc nhìn trực giao trên mặt phẳng XY. wgpu native là bản thử nghiệm kết xuất ngoài màn hình, mới được kiểm tra trên Windows với Vulkan.
- Chưa kiểm chứng trên GPU di động, các trình duyệt khác và phiên chạy dài nhiều giờ.
- Các package trên npm là bản alpha, được publish thủ công và không có npm provenance. Chưa quyết định có phát hành lên crates.io hay không.

Đọc thêm: [trạng thái triển khai và bằng chứng](docs/IMPLEMENTATION_STATUS.md) · [giới hạn hiện tại](docs/KNOWN_ISSUES.md) · [lộ trình](ROADMAP.md) · [nhật ký thay đổi](CHANGELOG.md) · [kiến trúc](docs/architecture/overview.md)

## Đóng góp và bảo mật

Xem [hướng dẫn đóng góp](CONTRIBUTING.md) và [quy tắc ứng xử](CODE_OF_CONDUCT.md). Hãy báo cáo lỗ hổng một cách riêng tư theo [chính sách bảo mật](SECURITY.md).

## Giấy phép

- **Mã nguồn**, bao gồm shader, theo giấy phép [Apache-2.0](LICENSE). Xem [NOTICE](NOTICE).
- **Các preset gốc** trong `presets/` và mô hình nhân vật đi kèm theo giấy phép CC BY 4.0. Xem [điều khoản về tài nguyên](ASSETS-LICENSE.md) để biết cách ghi công. Việc dùng Studio không làm thay đổi quyền sở hữu đối với hiệu ứng bạn tạo.
- **Mã của bên thứ ba** được trình bày trong [thông tin về bên thứ ba](THIRD_PARTY.md). [Tên gọi](TRADEMARKS.md) nói về tên dự án và các thương hiệu của bên thứ ba.
