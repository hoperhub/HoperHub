# Pilot và phạm vi mô-đun

| Màn | Thực hiện | Nguồn và giới hạn |
|---|---|---|
| Dashboard Hub | Header gọn, lọc kỳ, tối đa bốn ô chỉ số, danh sách theo dõi, truy cập nhanh, xu hướng ghi danh và chi tiết theo lĩnh vực | Dashboard V2 trả metric, queue, trend và tiền theo currency. Chưa có nguồn cho số giáo viên hoạt động, lịch sử thao tác toàn cục hay My Day cá nhân. |
| Học viên | Tên, trạng thái, trình độ, số kết quả và filter gốc. Tạo/sửa, panel hồ sơ, ghi danh và quan hệ được cấp quyền. | V1 People và Enrollments. Frontend giữ tìm theo tên, trạng thái và phân trang hiện hữu. Class/level filter, export/import và bulk chưa có hợp đồng phục vụ màn này. |
| Công việc | Danh sách có phân trang và bộ lọc, chi tiết dạng panel, tạo từ hồ sơ học viên hoặc từ danh sách. Dashboard mở danh sách theo hạn xử lý. | `/hub/tasks`, API `/api/v1/tasks`, migration `008-tasks.sql`. |
| Teacher và các mô-đun còn lại | Dùng shell chung. Giữ nội dung và luồng hiện hữu. | Đợt đổi layout từng mô-đun phụ thuộc review pilot. |

## Hợp đồng Công việc

- Các vai trò Hub có phạm vi **Việc của tôi** và **Việc tôi tạo**. Admin và CEO có thêm phạm vi **Tất cả công việc**.
- Người tạo, người phụ trách và quản lý có thể cập nhật trạng thái hoặc hạn. Người tạo và quản lý có quyền đổi người phụ trách.
- Công việc có một người phụ trách. Trạng thái gồm Cần làm, Đang làm và Hoàn tất. Hạn là ngày tùy chọn theo múi giờ Việt Nam. Bộ đếm hôm nay và quá hạn chỉ tính việc đang mở được giao cho tài khoản hiện tại.
- Người giao và người nhận việc gắn với học viên đều cần quyền đọc hồ sơ phù hợp tại thời điểm giao. Khi quyền xem hồ sơ bị thu hồi, API chi tiết công việc ẩn liên kết hồ sơ.
- Nhật ký ghi người thao tác và thay đổi người phụ trách, hạn hoặc trạng thái trong cùng giao dịch với bản ghi. API từ chối ghi từ bản đã cũ.
- Cần áp dụng migration `008-tasks.sql` trước khi khởi động phiên bản API mới. Dùng `npm run db:migrate` cho môi trường phát triển cục bộ.
