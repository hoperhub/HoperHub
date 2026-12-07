# Tiến độ refactor UI

## Option C · 05/12/2026

Đã rà giao diện chạy thực tế ở desktop, tablet và mobile. Vòng tiếp theo đưa lịch và việc cá nhân vào cùng một hàng Dashboard, nhóm Công việc theo hạn trên trang hiện tại, rút gọn panel và chuyển nút tạo Học viên lên cạnh tiêu đề. Xem [báo cáo rà soát trực quan](UI_VISUAL_REVIEW.md) để đối chiếu ảnh và các phần còn khác mẫu.

| Hạng mục | Trạng thái |
|---|---|
| Audit, baseline và hệ thống token | Baseline đã kiểm. Định hướng, catalog và token cập nhật cho Option C. |
| Shell | Đã triển khai và qua Playwright cho rail, sidebar theo mô-đun, header và drawer tại các ngưỡng đã kiểm. |
| Dashboard | Pilot qua kiểm tra kỹ thuật và bảy viewport. Chờ review thiết kế. |
| Học viên | Pilot qua kiểm panel, bàn phím, cảnh báo bản nháp, deep link và dữ liệu thật. Chờ review thiết kế. |
| Công việc | MVP đạt kiểm thử kỹ thuật với MySQL, API và Edge. Bản cục bộ đã áp dụng migration và chạy tại `localhost:3000`. Kiểm luồng giao từ hồ sơ, hoàn tất, phân quyền, Dashboard và điều hướng bàn phím. Chờ review thiết kế và kiểm bằng trình đọc màn hình. |
| Phần còn lại | Chờ review pilot trước các thay đổi riêng theo mô-đun. |

Đã đối chiếu bốn ảnh trong `docs/ui-reference/`. Dashboard có bố cục hai cột ở desktop rộng, biểu đồ ghi danh và lối tạo việc. Danh sách Học viên có lọc nhanh trạng thái, số kết quả và nhãn trình độ. Công việc có lối vào Hôm nay, Sắp tới, Quá hạn và Đã hoàn thành. Xem [định hướng](UI_DESIGN_DIRECTION.md), [đặc tả mô-đun](MODULE_UI_SPEC.md) và [báo cáo kiểm thử](UI_TEST_REPORT.md).

## Các đợt trước

| Mô-đun | Audit | Design | Implementation | Testing | Status |
|---|---|---|---|---|---|
| Baseline và cách ly template | Route, manifest, build graph | App-only TS | Exclude templates, giữ nguyên cây mẫu | Typecheck và build | COMPLETED |
| Foundation và shell | CMS code, tokens, layout, controls | Token scoped, chrome và table/rail | Tokens, AppShell, Dialog, PageContainer, FormSection | Playwright keyboard, sáu viewport | COMPLETED |
| Dashboard, báo cáo | V2 role/cutoff, chart và drill-down | Card, nhịp dọc và scope | Dùng khung và style mới | Playwright dashboard và route báo cáo | COMPLETED |
| Danh bạ và hồ sơ | Projection, lookup, quan hệ | Bảng/thẻ và form | Container và form shared | Browser tạo/sửa/tìm học viên, Teacher profile | COMPLETED |
| Học vụ và lịch | Catalog, lớp, ghi danh, agenda, attendance | Table/form/agenda | Container, fields, dialog và stylesheet | Route smoke, điểm danh và ghi chú qua trình duyệt | COMPLETED |
| Tuyển sinh và học thử | V1 intake, Lead/Trial, scope | Form và agenda | Component chung, intake public giữ chuẩn | Playwright form public, trial sheet và hành trình API | COMPLETED |
| Học phí và khoản thu | V2, vòng đời và Decimal | Table/form/card, badge | Container, controls chuẩn | Hành trình API V2 và đối chiếu số dư trong trình duyệt | COMPLETED |
| Tài khoản | V1 users, xúc tiến/khóa theo grant | Settings panel | Panel tài khoản cùng trạng thái và form grid | Admin khóa/mở dữ liệu giả, logout | COMPLETED |
| Khả năng tiếp cận danh sách | Rà bảng desktop/mobile và thông báo tải | Giữ bố cục, bổ sung quan hệ ngữ nghĩa và live region | DataTable và ResultsRegion dùng chung | Cây trợ năng Edge đạt tại 390/1440 px, chờ đọc thử bằng trình đọc màn hình | TESTING |
| Tính năng ngoài inventory | Đối chiếu route/controller | Theo mã hiện hữu | Không có route triển khai trong đợt này | Không có áp dụng | NOT STARTED |

Bốn batch đi từ baseline và tài liệu, qua foundation, rồi đến các nhóm route và hồi quy. Mỗi nhóm dùng nguyên route và hợp đồng. Bước nghiệm thu tiếp theo là nghe và xác nhận thông báo tải, tiêu đề hàng/cột khi lọc và chuyển trang bằng trình đọc màn hình. Các ca mở rộng được liệt kê trong [báo cáo](UI_TEST_REPORT.md).
