# Phase 2 · Growth

Chạy `npm run demo` từ thư mục gốc và đăng nhập bằng các tài khoản mẫu trong [README](../README.md). Dùng một học viên giả đã ghi danh và xếp vào lớp của giáo viên. Có thể tạo học viên theo luồng học thử của Phase 1 nếu cơ sở dữ liệu đang trống.

## Thử luồng Growth

1. **Sandy** vào **Đánh giá**, chọn chương trình và chốt phiên bản tiêu chí. Mỗi dòng là một tiêu chí. Mẫu thử dùng thang điểm 1–4.
2. **Giáo viên** chọn một học viên trong **Đánh giá**, chọn tiêu chí và ghi mức đánh giá kèm minh chứng. Vào **Coaching** để lập lịch, hoàn tất buổi, ghi nội dung và mục tiêu tiếp theo. Mở **Growth Passport** để xem chuyên cần, đánh giá và mục tiêu cùng nhau.
3. **Giáo viên** tạo báo cáo phụ huynh theo tháng, nhập nhận xét dành cho gia đình, xem trước rồi gửi duyệt. **Sandy** có thể trả bản nháp, duyệt hoặc công bố sau khi duyệt. Để sửa báo cáo đã công bố, tạo phiên bản mới trong cùng kỳ. Các phiên bản đã công bố giữ nguyên nội dung để đối chiếu.
4. **Sandy** tạo hoạt động **Challenge Club**, thêm học viên, ghi kết quả rồi chốt hoạt động. Ghi thành tích với minh chứng và cột mốc. Công bố hoạt động rồi công bố thành tích cần chia sẻ. Kiểm tra cột mốc xuất hiện trong Growth Passport.
5. Trong **Phụ huynh**, Sandy mở hồ sơ gia đình, đối chiếu danh tính và quan hệ rồi xác minh từng học viên. Tạo liên kết mời bằng email đã đối chiếu. Lời mời dùng một lần trong 48 giờ và do người phụ trách gửi riêng. Tài khoản đã kích hoạt vào `/parent`, chọn từng học viên đã xác minh và mở nội dung đã công bố.
6. Thu hồi quyền của một học viên trong hồ sơ phụ huynh. Tải lại cổng và thử mở trực tiếp URL cũ. Các học viên khác còn liên kết tiếp tục hiển thị.

## Phạm vi nội dung

- Giáo viên truy cập hồ sơ Growth của học viên thuộc lớp đang được phân công. Ghi chú buổi coaching chỉ hiển thị cho giáo viên phụ trách buổi và quản lý học thuật. Rio có quyền quản lý Growth cùng Sandy.
- Phụ huynh xem lịch lớp và coaching 15 ngày tới, điểm danh gần đây và các phiên bản báo cáo đã công bố. Báo cáo chứa nhận xét dành cho gia đình, tổng chuyên cần, kết quả tiêu chí và số buổi coaching hoàn tất.
- Minh chứng dạng văn bản, ghi chú coaching, mục tiêu coaching nội bộ và ghi chú kết quả hoạt động giữ trong Hub. Cột mốc thành tích được chia sẻ khi thành tích được công bố.
- Quy tắc thang điểm, cách lưu minh chứng dạng văn bản và xác minh quan hệ thủ công là mặc định chạy thử. Sandy và đội Hoper duyệt tiêu chí, mẫu nhận xét, nội dung được chia sẻ và quy trình xác minh trước khi sử dụng dữ liệu thật.

## Nâng cấp và kiểm tra

Trước khi nâng cấp staging, sao lưu MySQL và thử khôi phục trên schema riêng. Migration Growth thêm các bảng đánh giá, coaching, báo cáo phụ huynh và Challenge Club. Dùng bản sao staging để kiểm tra tài khoản, lớp, sao lưu và quyền truy cập trước khi phát hành. [Hướng dẫn pilot](MVP_PILOT.md)

`npm run check` kiểm tra cú pháp. `npm test` kiểm tra hồi quy Phase 1, migration và các tình huống Growth gồm duyệt, công bố, nhiều con, truy cập sai hồ sơ và thu hồi quyền. [OpenAPI](openapi.json) mô tả các endpoint và quyền.
