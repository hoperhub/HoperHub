# Quy tắc UI/UX Hoper Hub

Option C là hướng hiện hành. Dùng rail theo mô-đun và sidebar theo route đang mở. Panel Học viên dùng cùng chi tiết với trang đầy đủ và giữ ngữ cảnh danh sách. Đọc [đặc tả shell](APP_SHELL_SPEC.md) trước khi áp dụng pattern sang mô-đun khác.

## Điều hướng và cấu trúc

Breadcrumb trong topbar, mỗi trang một H1, mô tả có mục đích, CTA theo quyền, rồi filter hoặc nội dung. Sidebar theo role, aria-current và focus rõ. Rail có tooltip truy cập được, mobile drawer có Escape và trả focus. Chi tiết gắn URL ổn định và link về danh sách. API vẫn kiểm quyền khi mở trực tiếp.

## Data và form

Bảng compact, chữ căn trái và số căn phải, link ở tên. Filter đổi về trang một, giữ dữ liệu lúc tải, tổng lấy từ API. Tách trạng thái trống và filter không khớp. Sort và bulk actions chỉ hiện nếu hợp đồng có. Mobile dùng card cùng projection. Field có label, required và lỗi gắn id, validation server chi phối. Form create/edit dùng cùng bố cục. Khi lỗi giữ draft, hội thoại xác nhận nêu đối tượng và hậu quả. Nút pending tránh gửi trùng, live status sau phản hồi. Dữ liệu nhạy cảm và bản nháp ở bộ nhớ tab. Gắn role cho loading/error đúng mục đích.

| Module | Pattern |
|---|---|
| Public/login | Giữ locale, consent, form và redirect theo role |
| Hub/Teacher | Hàng chờ/buổi kế tiếp, KPI, lịch theo scope |
| Leads/trials | Table/agenda, filter, CTA theo trạng thái, lịch sử |
| People/Profile | Danh sách, chi tiết và quan hệ theo projection, lịch rảnh theo ngày |
| Catalog/Class/Enrollment | Catalog, roster, assignment và placement |
| Schedule/Attendance | Giờ VN, agenda, lưới bổ sung, version, Chưa ghi khác Vắng mặt |
| Tuition/Finance | Tabs link, tiền kèm đơn vị, CTA theo lifecycle |
| Reports | Kỳ/cutoff, chart có bảng, source link theo grant |
| Accounts | Panel kiểu settings, role/trạng thái và phân trang Admin |

## Review frontend

Dùng một live region ổn định bên ngoài vùng kết quả có `aria-busy` để thông báo đang tải. Bản hiển thị loading bên trong vùng kết quả chỉ phục vụ trình bày. Trong bảng đổi thành thẻ ở màn hẹp, giữ tiêu đề cột trong cây trợ năng và liên kết mỗi ô với tiêu đề hàng và cột.

Dùng một live region ổn định bên ngoài vùng kết quả có `aria-busy` để thông báo đang tải. Bản hiển thị loading bên trong vùng kết quả chỉ phục vụ trình bày. Trong bảng đổi thành thẻ ở màn hẹp, giữ tiêu đề cột trong cây trợ năng và liên kết mỗi ô với tiêu đề hàng và cột.

WCAG 2.2 AA là mục tiêu. Kiểm tương phản chữ 4,5:1 và viền 3:1, skip link, semantic headings, tên icon, Tab/Shift+Tab/Enter/Space/Esc, focus modal, live region, reduced motion và reflow. Dùng PascalCase, CSS class theo vai trò và semantic tokens, để logic domain trong module. Review trên sáu viewport, cùng loading/empty/error/save, role, deep link và thao tác API thật. Với settings hoặc tính năng mới, chỉ thêm UI khi chức năng thực tế tồn tại.
