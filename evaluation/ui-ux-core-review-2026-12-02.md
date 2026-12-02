# Rà soát admin và core Brandforge · 02/12/2026

Bản được rà là worktree `codex/brandforge-flow` dựa trên `6d48c44`, gồm cả các thay đổi local, và admin Next.js trong `brandforge-app`. Tại thời điểm kiểm tra, main trên GitHub cũng trỏ tới `6d48c44`. Mã giao diện `src/` của checkout admin vẫn là untracked. Việc clone main chưa tái tạo được toàn bộ bản đang đánh giá.

Đã mở Tổng quan, Tạo bài, Bản nháp và Cài đặt trên bản build local với dữ liệu mẫu, ở 1366 × 900 và 390 × 844. Các số đo phản ánh bố cục và luồng cụ thể này. Điểm bên dưới là đánh giá chuyên môn theo thang 1–5. Chưa đo thời gian thao tác với người dùng thật, lưu lượng Google hay chuyển đổi. Các phép thử xuất bài dùng máy chủ WordPress giả lập trên localhost.

## Heuristic Scorecard

| Heuristic | Score | Finding | Impact |
|---|---:|---|---|
| Visibility of system status | 2 | Hồ sơ có 5 URL nhưng 0 nguồn đã đọc. Số đếm đọc đúng, song đầu trang vẫn ghi “Bổ sung nguồn nghiên cứu”. Khi API trạng thái cấu hình trả lỗi, “Đang kiểm tra cấu hình…” và lỗi xuất hiện cùng lúc. | adds-friction |
| Match system and real world | 2 | Chủ đề là tên bài người viết nhìn thấy. Cùng bản nháp, nếu bỏ trống ô tiêu đề tùy chọn thì WordPress nhận “Untitled”. | reduces-trust |
| User control and freedom | 3 | Có xác nhận khi xóa khóa local. Tab Hệ thống chỉ nằm trong state của trang, tải lại sau khi mở SerpApi sẽ quay về danh sách brand. | adds-friction |
| Consistency and standards | 3 | Form cấu hình có ô nhập Application Password, trong khi màn xuất thiếu mật khẩu vẫn hướng dẫn chỉnh file bí mật và đọc README. | adds-friction |
| Error prevention | 2 | Nút xuất xét việc đã có mật khẩu. Các lý do chưa đủ điều kiện SEO/gate được in ngay trên nút nhưng vẫn có thể bấm và nhận từ chối. | adds-friction |
| Recognition over recall | 3 | Có liên kết tới từng vùng trong bài. Khi ghi đè persona và văn phong trong phần tạo bài nâng cao, người viết phải nhập ID bằng tay. | adds-friction |
| Flexibility and efficiency | 2 | Form tạo bài dùng chủ đề làm từ khóa, nhưng sau khi có 5 kết quả vẫn có 5 biểu mẫu đánh dấu đã đọc. Bước tiếp theo mà core đề xuất cho bản nháp mới là tạo hồ sơ bằng tay. | adds-friction |
| Aesthetic and minimalist | 2 | Trên bài mẫu có 0 mục đã viết, cùng màn hình đã có vùng chấm biến thể, ảnh, gu viết, xuất và xóa. Vùng nội dung dài 3.810 px trên desktop và 4.710 px trên điện thoại. | adds-friction |
| Error recovery | 2 | Khi không đọc được trạng thái khóa, màn hình không có thao tác thử lại ngay tại lỗi. Tab cài đặt hệ thống cũng mất sau khi tải lại. | adds-friction |
| Help and documentation | 3 | Có diễn giải rõ vì sao không thể phân tích với 0 nguồn đã đọc. Ở điểm thiếu cấu hình, cần đường dẫn thẳng đến đúng ô có thể sửa. | adds-friction |

## Design Law Audit

| Law | Pass/Fail | Detail |
|---|---|---|
| Fitts's Law | FAIL | Ở chiều rộng 390 px, “Tạo bài” cao 28 px, “Tiếp tục” 32 px. Tăng vùng chạm của thao tác chính lên 44 px. |
| Hick's Law | FAIL | Khi tác vụ hiện tại là đọc nguồn, vùng nội dung của bài mẫu vẫn có 71 phần tử thao tác đang được bố trí trên trang. Con số gồm liên kết, nút và ô nhập, kể cả những phần cần cuộn tới. |
| Doherty Threshold | FAIL | Khi mô phỏng API trạng thái trả 502, giao diện vẫn báo đang kiểm tra sau khi yêu cầu đã kết thúc. Người dùng không xác định được nên đợi hay thử lại. |
| Cleveland-McGill | PASS | Trang thống kê dùng thanh ngang để so sánh nhóm và đường xu hướng theo thời gian. Đạt ở cách chọn biểu đồ theo mã nguồn. |
| Miller's Law | PASS | Thanh bên có 6 điểm đến chính. Luồng SEO có 7 bước với chỉ báo tiến trình rõ. |
| Tesler's Law | FAIL | Sau khi core biết có URL đang chờ đọc và cả ID của nguồn, người dùng vẫn phải mở từng trang và ghi trạng thái từng nguồn trong luồng admin. |

## Top findings (ranked by impact)

1. **Điều kiện giao bản nháp** · `reduces-trust`. Bài mẫu dùng giá 185.000đ được duyệt. Sau khi cập nhật dữ kiện brand thành 199.000đ, bài vẫn xuất thành công với giá cũ. Chạy lại `final_gate` ngay trên bài đó trả về trượt. Phiếu duyệt hiện so khớp nội dung và tiêu đề nhưng thiếu phiên bản dữ kiện. Bổ sung dấu phiên bản của dữ kiện và quy tắc thực sự dùng khi duyệt, hoặc chấm lại điều kiện tương ứng trước lúc xuất. Ca nghiệm thu phải chặn trước khi tạo bài trên WordPress. [Core kiểm tra trước khi xuất](./../mcp_server.py#L5131)
2. **Danh tính của bài và của đích WordPress** · `reduces-trust`. Khi chỉ nhập chủ đề, trang bài hiển thị chủ đề còn payload xuất dùng “Untitled”. Thống nhất tiêu đề hiệu lực xuyên suốt danh sách, chi tiết, kiểm tra và xuất. Ngoài ra, đọc code cho thấy mật khẩu được tra theo brand, trong khi có thể đổi website và username độc lập. Ràng buộc mật khẩu với site và tài khoản đã thiết lập. Khi đổi đích, yêu cầu thiết lập lại kết nối trước lần xuất tiếp theo. Phát hiện về tiêu đề đã được tái hiện. Phát hiện về phạm vi mật khẩu là qua đọc code. [Tiêu đề core](../mcp_server.py#L548) · [Nạp mật khẩu](../content_core/wordpress.py#L78)
3. **Từ từ khóa tới dàn ý** · `adds-friction`. Phép thử bản mới trả về `create_seo_profile` dù core đã có công cụ tìm Google. Với 5 kết quả chờ đọc, core biết URL tiếp theo nhưng nút admin chỉ cuộn tới vùng nguồn. Cho host nhận một yêu cầu nghiên cứu có thể tiếp tục theo draft ID. Dùng kết quả tìm đã lưu, đọc các trang truy cập được, ghi hạng, thời điểm, câu hỏi người đọc và bằng chứng ngắn cho từng nhận định. Trang lỗi hoặc đọc một phần phải có trạng thái riêng. Host đề xuất hướng, dàn ý và giá trị riêng của brand để chủ bài duyệt. [Điều phối bước tiếp](../mcp_server.py#L4479) · [Ngữ cảnh theo mục](../content_core/writing_context.py#L77)
4. **Bàn làm việc của người viết** · `adds-friction`. Lúc chưa cấu hình WordPress, một bài đã qua gate nhận bước `export_wordpress`, còn công cụ xuất yêu cầu thiết lập đích. Dùng một kết quả thống nhất cho dashboard, trang bài và hành động xuất, gồm việc cần làm, ai làm, lý do bị chặn, vị trí sửa. Trang bài mở vùng đang cần xử lý, thu gọn công cụ phụ và vùng xóa. Dashboard hiện chỉ đưa đề xuất/mâu thuẫn trong gói brand vào “Việc cần xử lý”. Bổ sung các bài đang chờ người duyệt hướng, dàn ý hoặc duyệt cuối, kể cả khi đã ra ngoài 8 bài gần đây. [Điểm quyết định của core](../mcp_server.py#L4579)
5. **Cấu hình một lần và đo chất lượng thực tế** · `adds-friction`. Cho phép liên kết trực tiếp đến SerpApi và phần WordPress của brand. Hiển thị riêng trạng thái đã lưu và đã xác minh kết nối. Đặt thị trường/ngôn ngữ/thiết bị cùng hồ sơ chất lượng mặc định theo brand và định dạng. Khi tạo bài cần thấy giá trị kế thừa và có thể đổi riêng cho bài. Song song, dùng các bài khách đã sửa làm bộ đánh giá cho host đang dùng. Bộ mẫu model hiện tại có 6 ca văn bản cố định trên Mộc Brew giả lập. [Bộ mẫu hiện tại](../content_core/model_golden.py#L1)

## Kế hoạch nghiệm thu

| Thứ tự | Kết quả cần bàn giao | Phép đo đề xuất |
|---|---|---|
| 1 · Sửa đường giao bài | Tiêu đề nhất quán, phiếu duyệt phản ánh facts hiện hành, đích WordPress gắn với thông tin kết nối, hướng dẫn đúng khi bị chặn. | 4 ca đạt trên WP giả lập. Bỏ trống tiêu đề xuất đúng chủ đề. Đổi giá sau duyệt bị chặn trước khi tạo bài. Đổi site yêu cầu thiết lập lại. Thiếu đích dẫn đến đúng mục cấu hình. |
| 2 · Giảm thao tác mỗi bài | Từ khóa dùng cấu hình brand, host đọc và tổng hợp nguồn, người viết nhận bản tóm tắt để duyệt. Màn hình chỉ mở bước đang làm theo mặc định. | So cùng 5 brief trước và sau. Đếm thao tác tay từ tạo bài tới dàn ý, số lần nhập lại, số truy vấn tìm kiếm bị lặp, số nhận định truy về được nguồn. Mục tiêu luồng đủ nguồn là 0 lần đánh dấu tay và mọi nhận định có nguồn hoặc được ghi rõ là suy luận. |
| 3 · Đo chất lượng theo khách | Thử cùng một tập brief qua host/model thực tế, có người biên tập chấm ẩn danh. | Đề xuất 10 brief từ ít nhất 2 brand, có một ngành ngoài thực phẩm. Ghi phút sửa mỗi bài, tỷ lệ duyệt lần đầu, lỗi facts nghiêm trọng, độ khớp ý định và mức hữu ích của CTA. Dùng kết quả làm mốc trước khi thay đổi prompt hoặc ngưỡng. |

Đợt rà soát chạy được 927 test, bỏ qua 1 test. Sáu ca model golden khớp kết quả kỳ vọng, trong đó có cả bài phải bị loại. Hai số liệu này đo hồi quy trên bộ có sẵn. Chất lượng viết của model hiện tại cần đo riêng bằng brief và bài giao khách.
