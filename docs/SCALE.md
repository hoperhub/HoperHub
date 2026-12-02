# Phase 3 · Scale

Chạy `npm run demo` từ thư mục gốc. Dùng tài khoản mẫu **Học phí** để lập chi phí và bảng lương. Dùng **Rio** để duyệt hồ sơ được phân công, thiết lập thù lao và thử thông báo, đồng bộ lịch. [Tài khoản mẫu](../README.md)

## Chi phí, lương và phê duyệt

1. **Học phí** mở **Chi phí**, nhập nhóm chi, ngày phát sinh, số tiền VND và đính kèm PDF, PNG hoặc JPEG tối đa 1 MB. Gửi cho một tài khoản tài chính đang hoạt động khác người lập. Tài khoản được chỉ định mở **Phê duyệt** để duyệt hoặc trả lại với lý do. Chứng từ, quyết định và lịch sử nằm trong hồ sơ khoản chi.
2. **Rio** mở **Lương giáo viên** và nhập mức thù lao theo buổi hoặc theo giờ, có ngày hiệu lực. Hệ thống dùng mức gần nhất có hiệu lực vào ngày bắt đầu buổi theo giờ Việt Nam. Tính theo giờ dựa trên khoảng thời gian của buổi và làm tròn đến đồng.
3. **Học phí** tạo kỳ lương tháng. Bản nháp lấy các buổi lớp đã kết thúc và hoàn tất trong kỳ. Buổi hủy được loại khỏi kỳ. Buổi học bù có dòng riêng. Giáo viên dạy thay nhận dòng thù lao nếu được gán vào buổi. Thiếu mức thù lao sẽ chặn tính kỳ để tránh bỏ sót buổi. Khoản tăng, giảm hoặc hủy điều chỉnh cần lý do và có mã buổi để đối chiếu.
4. Người duyệt đối chiếu bảng theo buổi, báo lại chênh lệch hoặc duyệt sau ngày cuối tháng. Khi căn cứ đã đổi, người lập tính lại bảng trước khi gửi lại. Sau duyệt, dữ liệu kỳ lương và lịch sử được giữ để đối soát.
5. Trong **Báo cáo thu chi**, chọn tháng để đối chiếu học phí thực thu, chi phí đã duyệt theo nhóm và tổng lương đã duyệt. Chi phí tính theo tháng phát sinh. Học phí tính theo tháng ghi nhận khoản thu. Phê duyệt xác nhận số liệu nội bộ.

## Hàng đợi thông báo

Rio bật từng quy tắc, chọn người nhận, kênh và số giờ nhắc trước hoặc sau sự kiện. Các quy tắc mới mặc định tắt.

| Sự kiện | Người nhận có thể chọn |
| --- | --- |
| Lịch học thử | Giáo viên phụ trách hoặc tuyển sinh được phân công |
| Buổi học sắp diễn ra | Giáo viên phụ trách hoặc phụ huynh đã xác minh |
| Buổi học thiếu điểm danh | Giáo viên phụ trách hoặc quản lý học thuật |
| Học phí đến hạn | Phụ huynh đã xác minh hoặc nhóm học phí |
| Báo cáo đã công bố | Phụ huynh đã xác minh |

Máy chủ chạy hàng đợi mỗi phút khi đang hoạt động. Có thể dùng **Quét và xử lý ngay** trong bản thử. Hộp thư Hub hiển thị thông báo theo tài khoản và quyền truy cập hiện tại. Hàng đợi dùng mã sự kiện và người nhận để tránh gửi trùng. Sau khi đổi giờ học, lần nhắc đang chờ của lịch cũ mất hiệu lực. Một thông báo bị lỗi có thể thử lại khi sự kiện và quyền nhận vẫn còn hiệu lực.

## Tích hợp lịch trong môi trường giả lập

1. **Tích hợp lịch** lấy lịch lớp trong Hub làm nguồn chính. Dữ liệu thử gồm mã buổi, tên lớp, giờ bắt đầu, giờ kết thúc và trạng thái hủy. Rio có quyền yêu cầu đồng bộ và đối chiếu.
2. Đặt nhà cung cấp thử nghiệm ở trạng thái **Gián đoạn**, chọn buổi và gửi lịch. Kiểm tra trạng thái lỗi, lý do và nhật ký.
3. Chuyển trạng thái sang **Hoạt động** rồi thử lại. Khi thành công, Hub hiển thị mã xác nhận. Gửi lại cùng phiên bản dùng cùng yêu cầu. Nếu lịch nguồn đổi, gửi phiên bản hiện tại để cập nhật cùng mã lịch phía nhà cung cấp giả lập.
4. Kênh thông báo giả lập có thể dùng cùng trạng thái kết nối để thử lỗi và gửi lại. Kênh **Hộp thư Hub** sử dụng cơ sở dữ liệu của Hub.

## Nâng cấp và nghiệm thu

Migration `003-scale.sql` tự áp dụng khi khởi động. Trên staging, sao lưu theo [hướng dẫn pilot](MVP_PILOT.md) trước khi chạy migration. `npm run check` và `npm test` kiểm tra các luồng cũ, quyền truy cập chứng từ, lịch sử phê duyệt, lương dạy thay và học bù, thử lại thông báo và tích hợp. [OpenAPI](openapi.json)

Trước khi đưa vào vận hành, đội Hoper cần duyệt quy tắc thù lao, người lập và người duyệt, nguồn chứng từ và nhóm nhận thông báo. Việc kết nối dịch vụ thật cần nhà cung cấp được chọn, tài khoản thử nghiệm và đối soát trên staging.
