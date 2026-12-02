# brandforge-app

Admin nằm trong thư mục `admin/` của repo core. Chạy các lệnh bên dưới
từ thư mục này; mặc định core là thư mục cha của `admin/`. Cần cài
dependency Node bằng `npm ci` và tạo môi trường Python `.venv` ở thư mục
core trước khi chạy `npm run dev`.

Giao diện local của **brandforge** — công cụ viết nội dung AI mà phần
"trọng tài" (core) là một MCP server riêng. App này chỉ là lớp vỏ:
mọi phán quyết (cổng chất lượng, duyệt gói nghiên cứu, verdict gu
viết, xuất WordPress) đều do core quyết định; app hiển thị và chuyển
thao tác của chủ brand về core qua MCP streamable HTTP.

## Chạy — một lệnh

```bash
npm run dev
```

Lệnh này mở cả hai: nếu core đã chạy sẵn ở `BRANDFORGE_CORE_URL` thì
dùng lại (không khởi động thêm, không tắt nó); nếu chưa, nó tự khởi
động core (`mcp_server.py --transport http` trong thư mục core) rồi
mới mở app ở http://localhost:3000. Chỉ tiến trình do chính script
khởi động mới bị tắt khi bạn dừng.

Muốn chỉ chạy app (core tự lo): `npm run dev:app`.

## Bốn màn hình

1. **Tổng quan (`/`)** — mỗi brand một thẻ trực quan: số sự kiện, tỉ lệ
   nháp đã duyệt (thanh), kho văn phong đã gắn (chip), tiến độ gu viết
   (thanh 0→3 verdict), cổng gần nhất (badge ĐẠT/CHƯA ĐẠT + thanh mini
   Brand/Craft), số mục gói nghiên cứu đang chờ và mâu thuẫn mở.
2. **Gói nghiên cứu (`/brands/<brand>/pack`)** — màn hình trung tâm.
   Nguồn đã đọc (kèm nguồn bị loại vì chất lượng + lý do), các mục cấu
   hình AI đề xuất xếp theo loại, mâu thuẫn cần xử lý trước, và nút Áp
   dụng liệt kê chính xác những mục nào sẽ vào cấu hình thật.
3. **Bản nháp (`/drafts`, `/drafts/<id>`)** — danh sách nháp; mở một
   nháp để xem cổng chất lượng, chấm verdict gu viết, và xuất bản nháp
   WordPress.
4. **Kho văn phong (`/corpora`)** — các kho đã đăng ký ở cấp hệ thống
   (thanh độ lớn tương đối theo số từ) và lựa chọn kho cho từng brand.

## Nguyên tắc giao diện (theo chỉ đạo của Smith)

**Trực quan trước, chữ sau; càng ít cài đặt càng tốt.**

- Chất lượng hiển thị bằng **biểu đồ dumbbell**: mỗi trục chất lượng là
  một thanh — phần tô là điểm đạt được, vạch trên thanh là *sàn* của
  trục. Thanh không chạm vạch = trục đó rớt sàn, dù tổng điểm cao.
  Tổng có trọng số có thanh riêng đối chiếu mốc đạt. Số chi tiết nằm
  trên thanh, không nằm trong bảng chữ.
- Phán quyết cổng là trạng thái hình ảnh rõ ràng (badge ĐẠT/CHƯA ĐẠT +
  banner), vấn đề gom thành chip theo mục, bấm mới mở chi tiết
  (progressive disclosure) — không đổ đoạn văn dài lên màn hình.
- Tổng quan là thẻ trực quan, không phải hàng chữ: mọi trạng thái đều
  là thanh tiến độ, chip hoặc badge.
- Gói nghiên cứu: thẻ từng mục, nhãn loại bằng màu, provenance (nguồn
  gốc) thu gọn sau nút "Nguồn", payload dài cắt ngắn có nút mở rộng.
- **Cài đặt tối thiểu**: ngưỡng, sàn, trọng số sống trong core và
  KHÔNG xuất hiện trong UI. UI chỉ có đúng hai chỗ chạm vào cài đặt
  vì chúng thay đổi kết quả thật: chọn kho văn phong cho brand, và
  đích WordPress của brand (trên trang bản nháp).

## Quy tắc cứng: KHÔNG duyệt hàng loạt

Theo quyết định của Smith, gói nghiên cứu chỉ duyệt **từng mục một**
(duyệt / sửa rồi duyệt / bỏ). Giao diện này cố ý **không có bất kỳ
điều khiển duyệt hàng loạt nào** — không checkbox chọn nhiều, không
nút "duyệt tất cả". Đây là ràng buộc thiết kế, không phải tính năng
thiếu: đừng thêm vào. (Kiểm tra nhanh khi sửa code:
`grep -rn "duyệt tất cả\|approve.all\|selectAll" src/` phải trống.)

## WordPress — xuất bản nháp

Bài đã qua cổng được xuất thành **bản nháp** trên WordPress của
brand — không có đường nào xuất thành bài đăng (core ép
`status: "draft"` ở tầng payload và có test ghim chặt).

- Đích (site URL + username) đặt một lần ngay trên trang bản nháp,
  lưu ở core trong store không-bí-mật
  `content-core/data/wordpress_targets/<brand>.json`.
- Application Password có thể nhập tại Cài đặt → brand → WordPress.
  Giá trị được lưu trên máy chạy core, không đưa vào công cụ MCP và
  không hiển thị lại. Core đọc từ một trong hai chỗ:
  - file bí mật local `content-core/data/wordpress_secrets.json`
    (đã gitignore), định dạng `{"<brand_id>": "<application password>"}`;
  - hoặc biến môi trường `BRANDFORGE_WP_PASSWORD_<BRAND_ID>`
    (brand id viết hoa).
  Biến môi trường được ưu tiên; khi đã dùng biến môi trường thì sửa ở đó.
- SerpApi API key được đặt trong Cài đặt → Hệ thống → Tìm kiếm Google.
  Key lưu local trong `data/integration_secrets.json` (gitignore, không
  sao lưu) hoặc trong biến môi trường `SERPAPI_API_KEY` được ưu tiên.
  Cài đặt thông tin kết nối yêu cầu admin và core cùng chạy trên máy local.
- Xuất lại một bài đã xuất sẽ bị từ chối, trừ khi bạn chủ động bấm
  "Xuất lại" (tạo một nháp mới và thay bản ghi xuất).

## Cấu hình

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `BRANDFORGE_CORE_URL` | `http://127.0.0.1:8765/mcp` | Địa chỉ MCP HTTP của core |
| `BRANDFORGE_CORE_DIR` | `..` | Thư mục core (cho script dev) |
| `BRANDFORGE_CORE_PYTHON` | `<core>/.venv/bin/python` | Python chạy core |

Xem `.env.example`.

## Kiến trúc tóm tắt

- Next.js 16 (App Router) + React 19 + **Astryx 0.7.17** (design
  system của Meta, theme neutral, bản CSS dựng sẵn — không dùng
  StyleX compiler). Mọi layout bằng component Astryx; `npx astryx
  doctor --built .` phải pass trước khi bàn giao.
- Lớp client MCP: `src/lib/core/client.ts` — singleton trên
  `globalThis`, dùng SDK chính thức (`StreamableHTTPClientTransport`
  lo handshake + `Mcp-Session-Id`), tự kết nối lại một lần khi
  transport đứt. Wrapper có kiểu cho từng tool ở
  `src/lib/core/tools.ts`.
- Thao tác ghi đi qua route handler (`src/app/api/**`) để kiểm chứng
  được bằng curl; trang là server component đọc thẳng từ core.
- Next 16 `cacheComponents`/PPR cố ý **không** bật: app local một
  người dùng, mọi trang đọc dữ liệu sống — PPR không thêm giá trị gì
  mà còn cản trở. Trang nào cũng `force-dynamic`.

## Chưa làm (deferred, nói thẳng)

- **Đo thử gói nghiên cứu theo spec §8** (≤45 phút, ≤8 lần can thiệp,
  tỉ lệ duyệt nguyên văn 50–85%) — chưa đo; giao diện đã sẵn sàng cho
  buổi đo đó.
- **Xuất WordPress thật** — chờ Smith đặt Application Password vào
  file bí mật và chốt site đích cho từng brand. Exporter đã test đầy
  đủ với mock WP REST server ở phía core.
- Verdict gu viết cho 3 bài batch-1 của mambagiaokhoe vẫn chờ Smith
  chấm trong UI (đủ 3 verdict mới đúc kết được taste profile).
- Chưa có màn hình quản trị brand/facts/persona — cố ý giữ phạm vi
  bốn màn hình làm cho tốt thay vì thêm màn hình làm nửa vời.
