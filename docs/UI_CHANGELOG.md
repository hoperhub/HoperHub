# Nhật ký refactor UI

## 05/12/2026 · Rà soát trực quan trên trình duyệt

- Điều chỉnh tỷ lệ rail/sidebar, bổ sung lối tạo việc trên header và gộp hành động trong thanh panel.
- Đưa việc cá nhân lên vùng chính Dashboard, thu gọn bộ lọc, thống nhất lớp hover/selected của hàng và thêm tab Hoạt động cho Công việc.
- Lưu 16 ảnh Playwright trước/sau cùng kết quả hồi quy trong [báo cáo trực quan](UI_VISUAL_REVIEW.md).

## 05/12/2026 · Đối chiếu bốn mẫu Option C

- Cập nhật màu nền, màu chọn, tiêu đề sidebar và panel chi tiết theo ảnh mẫu.
- Dashboard dùng lưới cột chính và cột phụ, thẻ KPI, biểu đồ ghi danh kèm bảng số liệu và lối tạo công việc.
- Học viên có số kết quả, avatar chữ cái, nhãn trình độ và lọc nhanh theo trạng thái hiện hành.
- Công việc có lối điều hướng theo hạn và trạng thái, số kết quả và panel có khoảng đệm nhất quán.

## 05/12/2026 · Công việc

- Thêm danh sách Công việc, biểu mẫu giao việc từ hồ sơ học viên, cập nhật trong panel và nhật ký.
- Thêm dữ liệu, API và phân quyền Công việc. Dùng chung phạm vi đọc hồ sơ Học viên.
- Thêm số việc đến hạn hôm nay và quá hạn trên Dashboard, kèm liên kết đến danh sách đã lọc.

## 05/12/2026 · Option C

- Áp rail 48 px, sidebar theo mô-đun 220 px, topbar 48 px và drawer theo breakpoint qua shell chung.
- Bố trí lại Dashboard với bộ lọc kỳ, chỉ số gọn, danh sách việc cần xử lý, lịch trong ngày khi có dữ liệu và xu hướng ghi danh từ Dashboard V2.
- Học viên có chi tiết phải hoặc modal hẹp, giữ danh sách, lọc và trang. Preview dùng chung truy vấn, hồ sơ, quyền và form với route đầy đủ.
- Thêm đặc tả Option C, shell, mô-đun và catalog. Cập nhật hướng dẫn frontend về việc dùng token và template.

Tệp thực thi chính gồm `app/workspace/{shell,detail-panel,ui}.tsx`, `app/workspace/{tokens,workspace}.css`, `app/people/directory.tsx` và `app/reporting/reporting.tsx`. Hồi quy thêm thao tác rail, 1366 px, panel, bản nháp và tab trong `tests/ui/workspace.spec.ts`. Pattern shell, bảng, field và card tham chiếu mã CMS Full Form như ghi trong [catalog](COMPONENT_CATALOG.md).

## 04/12/2026

- Tách thông báo tải khỏi vùng kết quả đang bận ở Danh bạ, Tuyển sinh, Học vụ, Tài chính và Báo cáo.
- Bổ sung liên kết tiêu đề hàng và cột cho bảng dùng chung trên desktop và dạng thẻ mobile.

## 03/12/2026

- Áp bố cục từ CMS Full Form vào chrome Hoper: sidebar 248/64 px, topbar 64 px có toggle, breadcrumb, nhóm điều hướng, danh mục theo vai trò, drawer native và account disclosure.
- Tách tokens theo scope workspace, gộp màu control và nhịp panel. Chuẩn hóa PageContainer, FormSection, Dialog, Button ghost, table, badge và trạng thái dùng chung. Phản hồi ghi dùng live status inline đang có.
- Tách Field, Select, Action và API JSON client khỏi CRM. Các mô-đun tiếp tục xử lý CSRF, version, draft, retry và lỗi nghiệp vụ ở vị trí hiện hành.
- Nút đăng nhập chờ React gắn trình xử lý trước khi nhận thao tác. Playwright xác minh lần tải lạnh gọi đúng API đăng nhập.
- Áp khung cho Dashboard Hub/Teacher, People/Profile, học vụ/lịch, CRM/trial, finance, reports và Accounts. Accounts chuyển sang panel settings có badge trạng thái. Giữ route public/login và locale.
- Loại template khỏi TypeScript. Mẫu là nguồn đọc riêng, tài sản và dependency của mẫu không nằm trong build. Thêm Playwright 1.65.1 ở root devDependencies và lệnh test:ui, không thêm UI runtime dependency.
- Đặc tả design system và guideline là nguồn hiện hành cho UI nội bộ. Role và API đối chiếu theo mã, gồm lối vào Accounts và grant Admin hiện có. [Audit](UI_TEMPLATE_AUDIT.md) · [Báo cáo](UI_TEST_REPORT.md)
