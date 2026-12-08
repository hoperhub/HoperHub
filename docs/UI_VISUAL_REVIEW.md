# Hoper Hub · Rà soát trực quan Option C

05/12/2026. Ảnh chụp bằng Playwright và Edge từ ứng dụng Next.js production chạy cùng API Nest và MySQL 8.4 trên loopback. Hai bộ ảnh dùng cùng kịch bản dữ liệu hư cấu gồm 10 học viên, ghi danh và sáu công việc. Desktop dùng 1672×941 px theo kích thước ảnh mẫu. Tablet dùng 1024×768 px và mobile dùng 390×844 px. Trạng thái tải dùng một phản hồi API thật được giữ lại trong Playwright rồi cho đi tiếp.

## Vòng chỉnh bố cục sau phản hồi

| Màn | Ảnh vòng mới | Thay đổi quan sát được |
|---|---|---|
| Dashboard | [Desktop 1440 px](ui-review/layout-follow-up/dashboard-1440.png) | Thẻ việc cá nhân và lịch cùng hàng trên desktop. Lịch lấy buổi học và học thử sắp tới trong ngày theo giờ Việt Nam. Ảnh sử dụng trạng thái rỗng của fixture. |
| Học viên | [Desktop 1366 px](ui-review/layout-follow-up/student-split-1366.png) | Nút tạo nằm cạnh tiêu đề khi form đóng. Form mở ra trên hàng riêng. |
| Công việc | [Desktop 1440 px](ui-review/layout-follow-up/tasks-grouped-1440.png) | Danh sách nhóm theo thời hạn trên trang kết quả, bộ lọc thu gọn và các thuộc tính chỉ hiển thị một lần trong panel. |

Các ảnh trên chụp trong lượt hồi quy Edge với Next production, API và MySQL cách ly. Build và typecheck đạt, unit test đạt 10/10, Playwright đạt 5/5 trong 19,2 giây. Hai lượt đầu của bài kiểm bộ lọc thất bại vì định vị trường hạn xử lý không đúng. Lượt cuối định vị theo trường trong bộ lọc và xác nhận mở, chọn quá hạn, áp dụng và thu gọn. Bộ lọc, phân trang, trạng thái, lịch và biểu mẫu tiếp tục dùng hợp đồng hiện hành. Ảnh mẫu vẫn có dữ liệu và tính năng riêng như dự án, việc con, cấu trúc lớp và hoạt động toàn hệ thống.

## Ảnh trước và sau

| Màn/thao tác | Trước | Sau |
|---|---|---|
| Dashboard desktop | [Ảnh](ui-review/before/dashboard-desktop.png) | [Ảnh](ui-review/after/dashboard-desktop.png) |
| Danh sách Học viên và panel hồ sơ | [Ảnh](ui-review/before/students-desktop.png) | [Ảnh](ui-review/after/students-desktop.png) |
| Danh sách Công việc và panel chi tiết | [Ảnh](ui-review/before/tasks-desktop.png) | [Ảnh](ui-review/after/tasks-desktop.png) |
| Công việc tablet | [Ảnh](ui-review/before/tasks-tablet.png) | [Ảnh](ui-review/after/tasks-tablet.png) |
| Panel Công việc mobile | [Ảnh](ui-review/before/tasks-mobile.png) | [Ảnh](ui-review/after/tasks-mobile.png) |
| Danh sách mobile sau khi đóng panel | [Ảnh](ui-review/before/tasks-list-mobile.png) | [Ảnh](ui-review/after/tasks-list-mobile.png) |
| Menu điều hướng mobile | [Ảnh](ui-review/before/navigation-mobile.png) | [Ảnh](ui-review/after/navigation-mobile.png) |
| Đang tải danh sách Học viên | [Ảnh](ui-review/before/students-loading.png) | [Ảnh](ui-review/after/students-loading.png) |

Ảnh chuẩn dùng để đối chiếu gồm [Dashboard](ui-reference/01-dashboard.png), [Học viên](ui-reference/02-students.png), [Công việc](ui-reference/03-tasks.png) và [Option C](ui-reference/04-option-c.png). Kiểm thêm theo [Design System](DESIGN_SYSTEM.md), [UI/UX Guidelines](UI_UX_GUIDELINES.md) và [AppShell](APP_SHELL_SPEC.md).

## Phát hiện và chỉnh sửa

| Hạng mục | Giao diện trước sửa | Kết quả sau sửa |
|---|---|---|
| 1. Navigation Rail | Rail 48 px bó biểu tượng và vùng tương tác ở desktop rộng. Biểu tượng Tổng quan giống lưới quản trị. | Rail 60 px với mục 40 px và biểu tượng trang chủ. |
| 2. Contextual Sidebar | Sidebar Tổng quan chỉ có một liên kết. | Tổng quan Hub hiển thị các nhóm route theo quyền. Các trang nghiệp vụ vẫn dùng sidebar theo mô-đun. |
| 3. Global Header | Breadcrumb Công việc lặp nhãn. Header thiếu lối vào tạo việc theo mẫu. | Bỏ nhãn lặp và thêm nút Tạo việc dùng biểu mẫu hiện hành. |
| 4. Tỷ lệ workspace | Cột phụ ít nội dung. Danh sách việc bị tách khỏi vùng làm việc chính. | Dashboard đưa chỉ số, việc và xu hướng vào cột chính. Lối tắt và hàng chờ theo vai trò nằm ở cột phụ. |
| 5. Detail Panel | Liên kết mở chi tiết chiếm một thanh riêng. Form và nhật ký kéo dài panel Công việc. | Điều hướng, mở trang riêng và đóng nằm trong một thanh. Tab Thông tin và Hoạt động dùng chung primitive với Học viên. |
| 6. Typography | Tiêu đề xanh đậm và link gạch chân thường trực tạo cảm giác giao diện quản trị chung. | Chữ tiêu đề trung tính đậm hơn. Tên thực thể ưu tiên chữ nội dung và có gạch chân khi hover hoặc focus. |
| 7. Cỡ chữ | Tiêu đề Dashboard chung chung. Nhãn hiển thị thiếu phân cấp khi đứng cạnh giá trị. | Tên màn và lời chào rõ hơn. Nhãn bộ lọc compact dùng 12 px, trường nhập dùng 14 px, tiêu đề chính dùng 24 px. |
| 8. Khoảng cách | Bộ lọc và thao tác phân thành nhiều hàng. Biểu đồ cao so với lượng thông tin. | Bộ lọc compact dùng chung và đặt hành động cùng hàng khi đủ chỗ. Biểu đồ gọn hơn để hiển thị thêm nội dung. |
| 9. Căn hàng | Nhãn và giá trị trong panel xếp dọc. Ô bảng lệch trên khi có nhiều loại badge. | Metadata thành hai cột. Hàng desktop căn giữa theo chiều dọc. |
| 10. Mật độ | KPI và việc cá nhân rời nhau. Khung trắng bao quanh nút tạo học viên. | Việc cá nhân xuất hiện ngay sau KPI. Bỏ khung thừa quanh thao tác tạo học viên. |
| 11. Màu | Nền hover và trạng thái chọn dễ lẫn khi di chuột qua cùng hàng. | Token hover và selected khác nhau. Giữ màu semantic và chữ của badge. |
| 12. Bảng | Liên kết xanh cạnh badge xanh gây nhiễu độ ưu tiên. Vùng bảng Công việc thiếu bề mặt riêng. | Hàng thực thể nền trắng, tên dễ quét, nền chọn và dấu chọn ở mép hàng. Tiêu đề bảng và card mobile giữ quan hệ trợ năng. |
| 13. Nút | Nút tạo Công việc xanh nằm trong cả một dải trắng. | Tạo nhanh trong danh sách là disclosure có viền. CTA xanh dùng cho thao tác tạo ở header và xác nhận trong form. |
| 14. Form | Bốn dropdown Công việc rơi xuống nhiều hàng khi còn chỗ. | Trường và hành động co giãn. Mobile hiển thị hai cột khi vừa và giữ chiều cao chạm 44 px. |
| 15. Viền | Viền phân cách ở panel bị cộng thêm với toolbar và khung editor. | Một viền ở thanh panel, viền thẻ dùng ở nhóm thông tin và viền hàng mảnh. |
| 16. Bóng đổ | Kiểu bề mặt hiện có khá phẳng và phù hợp mẫu. | Giữ bề mặt phẳng. Bóng đổ dùng cho lớp nổi theo token hiện có. |
| 17. Hover | Hover có thể che trạng thái đang chọn. | Hover dùng màu riêng. Hàng đã chọn giữ nền chọn khi hover và focus. |
| 18. Selected | Hàng được chọn chỉ phân biệt bằng nền nhạt. | Thêm dấu xanh ở mép hàng, giữ `aria-current` của liên kết và trạng thái tab. |
| 19. Loading | Skeleton có sẵn nhưng xuất hiện thấp vì khung và hàng lọc cao. | Bộ lọc gọn đưa skeleton lên gần đầu danh sách. Vùng tải trực quan và thông báo trợ năng giữ nguyên. |
| 20. Responsive | Đóng panel sau khi đổi viewport có thể kéo trang tới hàng mở, làm phần trên biến mất khỏi khung nhìn. | Focus trở về trigger với `preventScroll`. Kiểm Android-size 390 px, tablet 1024 px và nhiều kích thước desktop. |

Các thay đổi mật độ dùng token chung, biến thể `FilterBar` compact, `DataTable`, `DetailPanel`, `DetailTabs` và layout Dashboard. CSS theo thành phần giới hạn ở cách đặt KPI, cột bảng điều khiển và form/panel có bố cục riêng.

## Kiểm thử

- Build production và typecheck đạt. Unit test đạt 10/10. Lượt hồi quy Playwright đạt 5/5 trong 19,1 giây trên Edge và MySQL cách ly.
- Playwright đã thu 8 ảnh ở mỗi lần chụp và kiểm không tràn ngang ở từng ảnh. Bản web mới đã khởi động trên cổng 3000, trang đăng nhập trả HTTP 200 và readiness trả `ok`.
- Bộ hồi quy kiểm điều hướng ở bảy viewport, phân quyền, bộ lọc, cập nhật Công việc, tab hoạt động, focus, danh sách Học viên và hành trình tuyển sinh → điểm danh → tài chính.
- Đã kiểm tra các ảnh desktop sau sửa và ảnh mobile khi đóng panel, panel hoạt động và trạng thái tải.

## Khác biệt còn lại và trở ngại

- Header dùng điều hướng và thao tác tạo việc hiện có. Tìm kiếm toàn cục, thông báo, trợ giúp và menu tạo nhiều loại cần hợp đồng tương ứng.
- Dashboard hiển thị KPI, xu hướng, lịch hàng chờ và công việc theo projection hiện hành. Biểu đồ cơ cấu lớp, so sánh tăng trưởng, nhật ký toàn hệ thống và giờ lịch minh họa cần nguồn dữ liệu riêng.
- Học viên giữ các trường được cấp quyền. Ảnh đại diện thật, mã học viên rút gọn, bộ lọc lớp, thao tác hàng loạt, ghi chú và dòng thời gian trong ảnh cần dữ liệu hoặc quyền bổ sung.
- Công việc dùng trạng thái, người phụ trách và hạn ngày. Độ ưu tiên, hạn theo giờ, Kanban/lịch, dự án, thẻ, việc con, nhắc nhở, bình luận và đính kèm cần nghiệp vụ riêng.
- Tài khoản mẫu trên bản localhost chính không đăng nhập được trong lượt kiểm này. Ảnh dùng bản production cục bộ riêng với thành phần chạy thật và dữ liệu hư cấu để hai lượt có cùng điều kiện. Trình đọc màn hình chưa được kiểm trực tiếp. Workspace thiếu Git metadata để đối chiếu diff theo commit.
