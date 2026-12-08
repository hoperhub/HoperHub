# Kế hoạch refactor UI

## Đợt Option C · 05/12/2026

Baseline → token và primitive → shell → Dashboard và Học viên → kiểm Playwright → Công việc theo hợp đồng đã chốt → review thiết kế. Tiêu chí Công việc gồm tạo từ hồ sơ, giao đúng phạm vi, xem danh sách theo hạn, hoàn tất, nhật ký và Dashboard cập nhật. Xem [định hướng](UI_DESIGN_DIRECTION.md), [shell](APP_SHELL_SPEC.md) và [phạm vi](MODULE_UI_SPEC.md).

1. Kiểm kê route, mô-đun và giao diện mẫu. Đo baseline và cô lập `templates` khỏi TypeScript.
2. Chuẩn hóa tokens, chrome, shell, primitive, layout và trạng thái trước khi đổi trang.
3. Áp shared UI vào dashboard, lịch, danh bạ, tuyển sinh, tài chính, báo cáo và tài khoản theo các batch. Giữ logic theo mô-đun và hợp đồng API.
4. Kiểm build, TypeScript, unit và Playwright bằng dữ liệu giả trong MySQL riêng. So sánh ảnh baseline và ảnh mới.

## Phụ thuộc và tiêu chí theo batch

| Batch | Phụ thuộc | Tiêu chí nghiệm thu |
|---|---|---|
| Baseline | Next docs cục bộ, manifest và mã template | Inventory map tới route/grant/API. Log lỗi gốc, chụp baseline, mẫu không vào TS hoặc routing. |
| Foundation | Tài liệu visual đã thống nhất | Tokens CSS scoped, topbar/sidebar/drawer/controls dùng chung, typecheck và build qua. |
| Mô-đun | Foundation và fixture thật | Kiểm lần lượt Dashboard/Profile/Calendar, People/Academic, CRM/Finance, Accounts/Reports. Giữ route, filter, use-case, payload và scope. |
| Hồi quy | Fixture mới, browser, test journey | Sáu viewport, không tràn ngang, keyboard và focus, ghi thực và báo cáo khớp, log ca không chạy và rủi ro. |

Rủi ro chính là quyền, đường dẫn chi tiết, focus, filter/phân trang, version, idempotency và độ chính xác tiền. Mỗi batch kiểm compilation và các luồng liên quan. Hoàn tác theo từng thay đổi JSX/CSS và giữ dữ liệu, workspace thiếu Git metadata nên cần so với bản sao baseline thay vì reset. Batch đạt khi route, API, quyền và thao tác cũ chạy, viewport đọc được và có bằng chứng kiểm thử.

## Nghiệm thu tiếp theo

Ưu tiên khả năng tiếp cận của danh sách. Kiểm thông báo tải có một live region bên ngoài vùng đang bận và mỗi ô dữ liệu trỏ tới tiêu đề hàng và cột trên desktop và mobile. Sau hồi quy tự động, nghiệm thu bằng trình đọc màn hình với các thao tác mở danh sách, lọc, đọc một hàng và chuyển trang. Kiểm phân trang dữ liệu lớn và các nhánh ghi mở rộng trên fixture riêng sau đợt này.

## Nghiệm thu tiếp theo

Ưu tiên khả năng tiếp cận của danh sách. Kiểm thông báo tải có một live region bên ngoài vùng đang bận và mỗi ô dữ liệu trỏ tới tiêu đề hàng và cột trên desktop và mobile. Sau hồi quy tự động, nghiệm thu bằng trình đọc màn hình với các thao tác mở danh sách, lọc, đọc một hàng và chuyển trang. Kiểm phân trang dữ liệu lớn và các nhánh ghi mở rộng trên fixture riêng sau đợt này.
