# Báo cáo hồi quy UI

## Bố cục Option C sau phản hồi · 05/12/2026

Build production, typecheck và 10/10 unit test đạt. Playwright đạt 5/5 trong 19,2 giây. Kiểm lịch hôm nay trên Dashboard, nhóm việc quá hạn/đã hoàn thành, bộ lọc thu gọn, panel, quyền và hành trình nghiệp vụ. Xem ba ảnh mới trong [báo cáo trực quan](UI_VISUAL_REVIEW.md).

## Rà soát trực quan Option C · 05/12/2026

Đã chụp 8 cặp ảnh trước/sau bằng Playwright trên bản production và MySQL fixture. Build production và typecheck đạt. Unit test đạt 10/10. Playwright đạt 5/5 trong 19,1 giây. Xem ảnh và phát hiện theo từng hạng mục trong [báo cáo trực quan](UI_VISUAL_REVIEW.md).

## Đối chiếu bốn mẫu Option C · 05/12/2026

Đối chiếu ảnh Dashboard 1440 px, panel Học viên 1366 px và panel Công việc 1440 px với bốn PNG trong `docs/ui-reference/`. Build production, typecheck và 10/10 unit test đạt. Lượt cuối đạt 5/5 Playwright trong 17,3 giây, gồm bảy kích thước màn hình, điều hướng bảng và panel, lọc Hôm nay/Đã hoàn thành, phân quyền và hành trình nghiệp vụ. Một lượt trước đó không thấy số thực thu mới ở lần đọc ngay sau khi xác nhận khoản thu. Lượt cuối trên fixture mới đạt cả bài này. Trang đăng nhập cục bộ trả HTTP 200 và health check đạt.

## Công việc · 05/12/2026

- Trên MySQL 8.4 `hoper_test` cách ly, migration `008-tasks.sql` được áp dụng và lượt chạy lại xác nhận schema hiện hành. Build production đạt và unit test đạt 10/10.
- Playwright đạt 5/5 trên Edge trong 19,4 giây. CEO tạo công việc từ hồ sơ, Tuyển sinh mở từ Dashboard và hoàn tất qua panel 390 px. Kiểm Escape, trả focus, nhật ký, lọc đến hạn/quá hạn và số đếm sau hoàn tất.
- API từ chối giao cho Giáo viên hoặc Tuyển sinh ngoài phạm vi hồ sơ, từ chối phạm vi quản lý của người nhận và bản ghi cập nhật từ phiên bản cũ. Khi đổi chủ hồ sơ, người nhận vẫn xem được công việc và API ẩn liên kết đến hồ sơ.
- Lượt chạy đầu chạm giới hạn đăng nhập trong bộ kiểm thử dùng chung. Spec Công việc dùng phiên thử nghiệm tạo trong schema cách ly. Các spec đăng nhập và hành trình cũ chạy qua luồng đăng nhập bình thường.
- Ngày 05/12/2026, migration `008-tasks.sql` đã áp dụng vào môi trường phát triển cục bộ. Sau khi build và khởi động lại, health check đạt, trang đăng nhập trả HTTP 200 và API Công việc trả HTTP 401 khi chưa có phiên. Kiểm tra bằng tài khoản quản lý trên Edge xác nhận Dashboard, đường dẫn Công việc, nhãn bộ lọc, điều hướng bàn phím và trả focus sau khi đóng menu trên màn hình 390 px. Review thiết kế và kiểm trực tiếp bằng trình đọc màn hình vẫn chờ nghiệm thu.

## Pilot Option C · 05/12/2026

| Kiểm tra | Kết quả |
|---|---|
| Baseline trước thay đổi | `npm run typecheck`, `npm run build` và 10/10 unit test đạt. Dùng ảnh baseline fixture đã có trong `.local/playwright/screenshots`. |
| Sau thay đổi | Typecheck ứng dụng và kiểu của spec Playwright, production build, 10/10 unit test đạt. Không có lệnh lint riêng trong manifest. |
| Playwright lượt cuối | 4/4 đạt trong 53,8 giây trên Edge, API Nest và MySQL 8.4 `hoper_test` cách ly. |
| Manager | Dashboard không tràn ngang tại 1920×1080, 1440×900, 1366×768, 1280×800, 1024×768, 768×1024 và 390×844. Kiểm điều hướng, co sidebar, lỗi 503/thử lại, tạo/sửa/tìm học viên, panel 1366 px, tab bằng phím, Escape, cảnh báo bản nháp, modal 390 px và deep link giữ bộ lọc. |
| Admin và Teacher | Kiểm quyền route, chuyển mô-đun, tài khoản mẫu, đăng xuất, lịch và filter học thử. |
| Liên thông | Intake → tuyển sinh → ghi danh → điểm danh và ghi chú → hóa đơn và phân bổ. Luồng kiểm chứng bằng API và các bước trình duyệt như spec. |

Ảnh trong `.local/playwright/option-c/` gồm Dashboard ở bảy viewport, rail, sidebar theo mô-đun, panel Học viên 1366 và 390 px, màn chi tiết, bảng, biểu mẫu, drawer, lịch Teacher và hồ sơ liên quan. Đã đọc trực quan Dashboard và bố cục Học viên 1366 px. Ảnh từ môi trường dev có thể có chỉ báo Next.

Lượt đầu locator mobile tìm link qua một scope bảng lồng sai. Đã sửa locator và chạy lại toàn bộ. Đây là kết quả trước khi nhận bốn ảnh chuẩn. Kiểm trực tiếp bằng trình đọc màn hình vẫn chưa nghiệm thu.

## Kiểm khả năng tiếp cận ngày 04/12/2026

- `npm run typecheck`, kiểm kiểu riêng cho cấu hình và spec Playwright, `npm test` (10/10) và `npm run build` đạt.
- Edge kiểm trực tiếp HTML kết xuất từ `DataTable`, `ResultsRegion` và stylesheet hiện hành tại 390 và 1440 px. Cây trợ năng có một thông báo tải bên ngoài vùng bận, ngừng hiển thị nội dung thông báo khi tải xong và giữ tiêu đề cột. Ô trạng thái liên kết đúng với tiêu đề hàng và cột.
- Đã bổ sung các kiểm tra ngữ nghĩa vào spec Playwright của luồng Danh bạ. Lượt này chưa chạy lại bộ liên thông trên MySQL fixture và chưa nghe thông báo bằng trình đọc màn hình. Kết quả 4/4 bên dưới thuộc đợt 03/12.

## Hồi quy ngày 03/12/2026

Ngày 03/12/2026. Windows, Node 26.4, Next 16.5, Edge Chromium và Playwright Test 1.65.1. MySQL 8.4 `hoper_test` và API/Next chạy loopback trên cổng riêng, dùng migration/seed hiện hành và tài khoản giả. Khi chạy `npm run test:ui`, cung cấp HOPER_ORIGIN, HOPER_DATABASE_URL, HOPER_MYSQL_CA_FILE và HOPER_DEV_PASSWORD của fixture, cùng HOPER_TRIAL_DEMO=1. Test xác minh cookie phiên có trong DB fixture trước ghi. Tạo fixture mới cho mỗi lượt hành trình vì bảng phí cùng kỳ và hạn mức login được giữ trong môi trường.

| Lệnh / kiểm tra | Baseline | Sau refactor |
|---|---|---|
| npm run typecheck | Lỗi TS2307 và lỗi liên quan dưới templates | PASS |
| npm test | 9/9 | PASS 9/9 |
| npm run build | Bundle được, dừng ở lỗi TS của templates | PASS |
| lint | Repo không có script lint | Không có lệnh áp dụng |
| Playwright baseline | 4 ảnh trang và drawer bằng fixture | Lưu riêng, giữ nguyên |
| Playwright hồi quy | Chưa có suite trong repo | PASS 4/4 với fixture mới và Microsoft Edge |

| Ca kiểm | Kết quả cuối |
|---|---|
| Manager | Điều hướng và layout sáu viewport, CTA sidebar, loading và 503 mô phỏng có retry, tạo/sửa/tìm học viên thật, empty và xóa bộ lọc. |
| Admin | Menu nghiệp vụ, tài khoản, khóa và mở lại account fixture, logout và URL bảo vệ. |
| Teacher | Lịch, lớp, hồ sơ, filter học thử trên mobile, Escape/trả focus, mở Hub theo URL bị từ chối. |
| Luồng liên thông | Gửi intake và nhận mã bằng browser. Journey API tạo Lead đã ghi danh, lớp và lịch. Teacher nhập điểm danh và ghi chú bằng browser. API phát hành, xác nhận và phân bổ. Finance đối chiếu hóa đơn còn 800.000 VND và thực thu 400.000 VND trên UI. |

Ảnh baseline trong `.local/ui-refactor/evidence/baseline`, ảnh sau thay đổi trong `.local/playwright/screenshots`. Playwright chạy 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024 và 390×844 trên Dashboard, kiểm thêm danh sách desktop/mobile, form, chi tiết, loading, empty, sidebar co gọn, drawer, trang Accounts và màn nghiệp vụ. So sánh ảnh Accounts cùng actor và Dashboard để kiểm khoảng lề, viền, phân cấp và chrome. Trình dev có chỉ báo Next trong ảnh.

Các lượt đầu điều chỉnh hai locator Playwright. Alert 503 cần scope vào main và ô điểm danh dùng role combobox với tên học viên. Một lượt tải lạnh gửi form tới trang đăng nhập trước khi React gắn handler. Nút nay chờ hydration, và test xác nhận POST thành công qua đúng endpoint. Kiểm keyboard Enter/Escape, giữ/trả focus, tên và required label, tương phản các cặp màu token chính. Kiểm bằng trình đọc màn hình, thiết bị thật, phân trang với dữ liệu lớn và toàn bộ nhánh mutate vẫn còn mở. Sort, bulk và delete được kiểm khi có thao tác UI tương ứng.
