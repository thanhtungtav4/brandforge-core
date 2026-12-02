# Kế hoạch cải tiến Brandforge · 02/12/2026

## Mục tiêu

Một người vận hành có thể tạo bài từ brand và từ khóa, theo dõi tiến trình trực quan, chỉ xử lý các quyết định cần mình duyệt, rồi giao bài dưới dạng bản nháp WordPress. Core giữ vai trò kiểm tra và điều phối. Model trong ứng dụng host thực hiện các tác vụ AI theo khả năng của host.

Chất lượng cần đo bằng bài thực tế, thời gian sửa và độ đúng của thông tin. Không dùng kết quả test đơn thuần để kết luận AI viết tốt.

## Hiện trạng và phạm vi

- Mốc review là commit `6d48c44` và thay đổi local trên nhánh `codex/brandforge-flow`. Admin có mã trong `/Volumes/Manager Data/Project 3/brandforge-app`; nhiều file app đang ở trạng thái untracked. Trước mỗi vòng kiểm tra trạng thái Git, xác định đúng checkout và bảo toàn thay đổi hiện có.
- Core đã có tìm kết quả organic qua SerpApi, hồ sơ nguồn, các bước duyệt hướng/dàn ý, kiểm tra nội dung và xuất bản nháp. Tìm URL và ghi nguồn là năng lực đã có trong bản local; tự đọc năm bài, tổng hợp và viết trọn quy trình chưa được xác nhận hoạt động tự động từ admin.
- Admin đã có nơi nhập khóa SerpApi và Application Password. Mới kiểm thử bằng dữ liệu giả; chưa xác nhận kết nối với tài khoản thật. Giữ khả năng vận hành khi dịch vụ lỗi hoặc chưa cấu hình.
- Ngưỡng brand 85, craft 70 và sàn chất lượng theo thiết kế hiện tại giữ nguyên. Mọi lần giao WordPress tạo bản nháp để con người duyệt.

## Trình tự và phụ thuộc

| Vòng | Kết quả chính | Phụ thuộc |
|---|---|---|
| 0 | Chốt baseline và hiện trạng mã | Không |
| 1 | Sửa tính đúng đắn trước khi giao bài | Vòng 0 |
| 2 | Trạng thái công việc dùng chung và đồ họa 2D | Vòng 1 cho các trạng thái xuất/kiểm tra |
| 3 | Cấu hình theo brand và xử lý lỗi kết nối | Vòng 0; dùng trạng thái từ vòng 2 |
| 4 | Nghiên cứu 5 nguồn đến dàn ý có người duyệt | Vòng 2–3; cần host có khả năng đọc web hoặc cách nhập nguồn |
| 5 | Viết, review và cải thiện chất lượng bằng bài thực tế | Vòng 4 |
| 6 | Đo toàn hành trình, review độc lập và bàn giao | Các vòng trong phạm vi đợt |

Có thể chuẩn bị thiết kế 2D và bộ brief song song, nhưng nghiệm thu từng vòng theo thứ tự phụ thuộc. Mỗi vòng là một thay đổi review được, không ấn định ngày hoàn thành khi chưa có baseline.

## Vòng 0 — Baseline và hợp đồng

1. Ghi commit, diff core/app, nơi chạy thực tế và kết quả test. Xác định cách quản lý mã admin hiện chưa được Git theo dõi trước khi chuẩn bị commit hoặc đồng bộ; không ghi đè file hay dữ liệu đang có.
2. Dựng fixture tối thiểu gồm brand, facts, bản nháp và WordPress giả lập. Tái hiện hai lỗi đã tìm thấy: bài không có tiêu đề xuất thành `Untitled`; giá thay đổi sau gate nhưng bài vẫn xuất được.
3. Chọn 5 brief cho phép thử thao tác trước/sau, gồm trường hợp đủ nguồn, thiếu nguồn và không có khóa. Ghi thao tác tay, thời gian, số kết quả đọc được và số lần tìm lại.
4. Định nghĩa nguồn dữ liệu cho tiến trình: `step`, người thực hiện, lý do chờ và hành động gợi ý từ core. Xác định cách báo dữ liệu cũ, lỗi kết nối, bài nhập WordPress và bài không dùng SEO.

**Nghiệm thu:** các phép tái hiện có kết quả và dữ liệu đầu vào lưu ở môi trường thử; baseline có số đo hoặc ghi rõ chưa đo. Không thay đổi dữ liệu khách để kiểm thử.

## Vòng 1 — Độ tin cậy trước khi xuất

1. Chốt tiêu đề hiệu lực duy nhất cho hiển thị, kiểm tra và payload WordPress. Nếu chưa nhập tiêu đề, dùng chủ đề khi hợp lệ; bản cũ thiếu cả hai phải yêu cầu bổ sung trước khi xuất.
2. Ràng buộc kết quả gate với nội dung, tiêu đề và phiên bản của facts, brand rules cùng cấu hình kiểm tra thực sự dùng. Khi dữ liệu liên quan đổi, trả lý do cụ thể và yêu cầu chạy lại gate. Xác định chính sách an toàn cho bản ghi gate cũ chưa có bằng chứng phiên bản.
3. Ràng buộc mật khẩu WordPress với website và username. Khi đổi đích, không ngầm dùng thông tin cũ cho đích mới; có luồng thiết lập lại và cách chuyển đổi dữ liệu cũ không làm mất bí mật.
4. Trả lý do xuất bị chặn từ core: thiếu đích, chưa có thông tin kết nối, gate cũ/trượt, SEO chưa sẵn sàng, kết quả xuất chưa rõ. Cung cấp hành động tương ứng ở admin.
5. Giữ đối soát lần xuất bị mất phản hồi, không tạo trùng do retry; bảo toàn kiểm tra brand, SEO review và chế độ bản nháp.

**Kiểm thử fail-first:** hai lỗi baseline; thay đổi từng loại đầu vào; giá trị cũ/legacy; đổi site hoặc username; gate trượt; sửa bài sau duyệt; lỗi giữa lúc tạo bài; thao tác đồng thời. Xác nhận 0 request tạo post khi bị chặn. Chạy lại full suite và probe WordPress giả lập.

**Nghiệm thu:** hai phép tái hiện được sửa, không có bài trùng trong ca mất phản hồi, UI hiển thị đúng lý do và đường xử lý.

## Vòng 2 — Tiến trình 2D và bàn làm việc

### Hợp đồng trạng thái

1. Mở rộng trạng thái do core cung cấp thành một cấu trúc dùng chung cho dashboard, trang bài và công cụ MCP: bước hiện tại, trạng thái, actor, thông điệp, lý do chờ, hành động, đường dẫn và tiến độ có căn cứ.
2. Nhóm các bước thực tế thành bảy chặng: **Tìm nguồn → Phân tích → Duyệt dàn ý → Viết bài → Kiểm tra → Duyệt bài → WordPress**. Bước duyệt hướng nằm trong chặng phân tích/dàn ý và vẫn được thể hiện khi đến lượt quyết định.
3. Dùng trạng thái hoàn thành, đang thực hiện, chờ người dùng, cần xử lý và chưa bắt đầu. Khi bài/facts/outline đổi, chặng liên quan có thể lùi về cần kiểm tra lại. Nếu thiếu hoặc không đọc được dữ liệu, hiển thị chưa xác định.
4. Chỉ hiển thị “đang chạy” khi có tín hiệu tác vụ thực sự đang chạy. Kết quả nguồn và tiến độ mục viết dùng số thực có sẵn; không tự suy ra phần trăm hoặc thời gian hoàn thành.

### Giao diện

1. Đặt bản đồ 2D trên trang bài. Mỗi chặng có biểu tượng, nhãn và trạng thái; chọn chặng mở chi tiết, lý do và hành động. Bên dưới là thẻ việc tiếp theo với một nút chính.
2. Khi cần người duyệt, nêu rõ nội dung cần quyết định. Khi bị chặn, đưa liên kết tới đúng nơi xử lý. Các chức năng ít dùng và vùng xóa đặt sau phần công việc chính.
3. Điện thoại dùng dạng dọc hoặc một dòng tóm tắt với nút xem toàn bộ. Vùng chạm của hành động chính tối thiểu 44 px; hỗ trợ bàn phím, nhãn đọc màn hình và không phụ thuộc màu sắc.
4. Dashboard hiển thị việc đang chờ và bài bị chặn, bao gồm bài ngoài 8 bài gần đây. Có trạng thái tải, lỗi và thử lại; không biến lỗi kết nối thành trạng thái rỗng.

**Kiểm thử:** ánh xạ mọi bước hiện có, bài thường/bài SEO/bài nhập WP, lỗi đọc core, thiếu dữ liệu, trạng thái lùi sau sửa, click từng chặng và reload. Đo cùng mẫu ở desktop 1366 × 900 và mobile 390 × 844.

**Nghiệm thu:** một nguồn trạng thái phục vụ cả ba nơi; các trạng thái đúng theo core; không cuộn ngang ở hai kích thước thử; người dùng tới đúng bước chỉ với một hành động từ thẻ việc tiếp theo.

## Vòng 3 — Cài đặt đầy đủ, ít nhập lại

1. Tổ chức cài đặt thành hệ thống và theo brand, có URL trực tiếp cho từng mục. Từ lỗi kết nối hoặc bước xuất, mở đúng biểu mẫu liên quan.
2. Quản lý SerpApi và WordPress với trạng thái chưa cấu hình, đã lưu, lỗi và đang dùng biến môi trường. Nếu thêm “kiểm tra kết nối”, hiển thị riêng kết quả kiểm tra và thời điểm; kiểm tra bằng API phù hợp, nêu rõ chi phí nếu có.
3. Cho đặt mặc định tìm kiếm theo brand: quốc gia, ngôn ngữ, địa điểm, thiết bị. Ưu tiên giá trị đặt riêng cho bài, rồi brand, rồi mặc định hệ thống; ghi bối cảnh thực dùng trong mỗi lần tìm.
4. Cho chọn hồ sơ chất lượng mặc định theo brand và định dạng, có thể chọn khác cho một bài. Thông báo rõ profile và ngưỡng đang áp dụng; bảo toàn chất lượng tối thiểu.
5. Dùng danh sách chọn cho persona/style thay vì nhập ID. Rà những mục facts/brand đang chỉ đọc hoặc phải qua gói nghiên cứu và dẫn người dùng đúng nơi có thể sửa. Xử lý riêng brand mặc định đang đọc từ cấu hình live.
6. Khi tải trạng thái thất bại, ngừng báo đang tải, nêu lỗi và cho thử lại. Không gửi bí mật vào log, kết quả MCP hoặc backup; kiểm tra lưu local và chính sách ưu tiên biến môi trường.

**Nghiệm thu:** reload giữ đúng mục cài đặt; sửa/xóa kết nối và lỗi có thể phục hồi; cấu hình riêng bài, brand và hệ thống áp dụng đúng thứ tự; dữ liệu cũ được đọc đúng; không lộ giá trị bí mật.

## Vòng 4 — Tự động nghiên cứu từ khóa

### Luồng mong muốn

`Tạo bài → tìm tối đa 5 kết quả organic → đọc nguồn → phân tích → duyệt hướng → đề xuất và duyệt dàn ý`.

1. Với bài mới, dùng từ khóa và bối cảnh tìm kiếm từ bước cấu hình; gọi SerpApi một lần có chủ đích. Ghi thời điểm, tham số, vị trí organic, URL, tiêu đề, nguồn cung cấp và số kết quả thực nhận.
2. Host đọc từng trang theo khả năng thực tế và ghi `read/partial/failed/excluded`, lý do, thời điểm và URL thay thế. Không đánh dấu đã đọc chỉ vì đã có URL. Khi host không có quyền web, cung cấp đường nhập nội dung/nguồn thủ công.
3. Host tổng hợp ý định tìm kiếm, câu hỏi người đọc, chủ đề phổ biến, điểm còn thiếu và góc riêng phù hợp brand. Mỗi nhận định có liên kết nguồn hoặc nhãn suy luận. Nguồn đối thủ là tham khảo, facts của brand chỉ lấy từ dữ kiện đã được duyệt.
4. Host đề xuất hướng bài, sau đó tạo dàn ý theo hướng được duyệt. Mỗi mục có mục tiêu, câu hỏi cần trả lời, các nhận định liên quan và thông tin brand cần kiểm chứng. Người dùng duyệt từng quyết định.
5. Bảo toàn trạng thái khi gián đoạn; retry không tự thực hiện lại tìm kiếm trả phí hoặc ghi đè nghiên cứu đã có. Ghi lỗi, thiếu nguồn và tùy chọn xử lý. Kiểm soát kích thước nội dung và tránh lưu toàn văn đối thủ theo mặc định.
6. Tích hợp với host MCP hiện có. Xác minh host có thể nhận nhiệm vụ, truy cập web và gọi tool liên tục. Nếu admin không thể chủ động điều khiển host, hiển thị thao tác tiếp tục trong host và trạng thái chờ thay vì giả lập chạy nền.

**Kiểm thử:** 5 nguồn đủ, kết quả dưới 5, trang lỗi/cắt nội dung, sai vị trí organic, timeout, quota, thiếu key, tìm trùng, hai tác vụ đồng thời, nguồn thay thế và host không có web. Dùng provider và trang giả lập cho kiểm thử lặp lại; chỉ xác nhận live khi có tài khoản do chủ dự án cấu hình.

**Nghiệm thu:** với nguồn đọc được, không cần đánh dấu thủ công từng nguồn trong host đã hỗ trợ; mọi nhận định có provenance hoặc ghi rõ suy luận; hướng/dàn ý được người dùng duyệt; trạng thái và chi phí lượt tìm được hiển thị trung thực.

## Vòng 5 — Viết, review và chất lượng

1. Dùng outline đã duyệt, facts và ngữ cảnh brand để host viết từng mục. Truyền mục tiêu, câu hỏi người đọc, thông tin được phép dùng và ngữ cảnh đoạn trước; tránh tạo claim không có bằng chứng.
2. Sau từng mục, hiển thị lỗi và đề nghị sửa theo phần cụ thể. Không đánh đồng điểm tự động với độ đúng hoặc hữu ích; cho phép người viết sửa và kiểm tra lại.
3. Review toàn bài theo intent, tính hữu ích, facts, giọng brand, tính nguyên bản, CTA và các yêu cầu chuyên môn. Với nội dung cần chuyên gia, ghi rõ trạng thái duyệt của con người.
4. Thử tối thiểu 10 brief trên hai brand, gồm một ngành ngoài thực phẩm nếu dữ liệu sẵn có. Chấm bằng rubric thống nhất, ghi model/host, thời gian sửa, số vòng sửa, lỗi facts nghiêm trọng và tỷ lệ duyệt lần đầu. Nếu chưa có dữ liệu thật, đánh dấu thử nghiệm còn chờ.
5. So sánh cùng brief trước/sau. Chỉ điều chỉnh prompt hoặc rule khi có lỗi tái hiện và phép đo cho thấy cải thiện; chạy lại bộ kiểm tra cũ để phát hiện hồi quy.

**Nghiệm thu:** bộ brief và rubric có kết quả đo được, báo cáo các bài thất bại và giới hạn. Không kết luận hiệu quả SEO hoặc chuyển đổi khi chưa có dữ liệu thực tế.

## Vòng 6 — Bàn giao

- Chạy toàn bộ test core, các probe tái hiện, bộ model golden, lint/build app và kiểm tra giao diện desktop/mobile. Ghi số pass/skip và lý do.
- Review độc lập cho vòng lớn theo quy trình dự án; rà các bất biến về facts, gate, WordPress và bí mật.
- Kiểm tra backup/restore dữ liệu liên quan và khả năng tiếp tục với hồ sơ cũ.
- Báo cáo số liệu trước/sau: số thao tác, thời gian, tỷ lệ nguồn đọc được, lỗi claim, số lần sửa và lỗi còn mở.
- Kiểm tra trạng thái hai checkout và cách đưa mã admin vào version control. Chỉ commit/push phạm vi đã được triển khai và được phép; ghi rõ khi chưa thể bàn giao qua Git.

## Quyết định cần chốt trong lúc triển khai

- Khả năng đọc web và gọi MCP của host thực tế sẽ quyết định mức tự động hóa. Đo trước khi cam kết nút chạy xuyên suốt.
- Quy ước tính nguồn đủ, ngoại lệ và người duyệt chuyên môn dùng theo đặc tả SEO hiện hành; thay đổi cần được ghi rõ và kiểm thử.
- Cơ chế gắn phiên bản gate cần bao phủ đúng cấu hình được dùng, kể cả dữ liệu legacy và thay đổi đồng thời.
- Vị trí quản lý mã admin cần được xác định trước khi push vì checkout hiện có nhiều file chưa theo dõi.

Nguồn: [Review UI/UX và core](../evaluation/ui-ux-core-review-2026-12-02.md), [Đặc tả 5 nguồn](seo-five-source-feature.md), [Kế hoạch 5 nguồn trước đây](seo-five-source-implementation-plan.md).
