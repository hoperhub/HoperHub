# Hoper Hub · Chỉ mục tài liệu

**03/12/2026.** Mã P0 đã có và có bằng chứng local. Thiết kế và tiêu chí phát hành vẫn **PROPOSED**. Root dự án là `C:\KLTN\hoperHub` và thư mục tài liệu là `C:\KLTN\hoperHub\docs`.

Hoper Hub phục vụ Hoper English, một trung tâm tiếng Anh trực tuyến. Website tiếp nhận đăng ký học thử. Không gian làm việc nội bộ đưa hồ sơ từ tư vấn, học thử và ghi danh đến xếp lớp, điểm danh, học phí và báo cáo. MVP cần vận hành được một lớp thí điểm bằng dữ liệu giả lập và cung cấp bằng chứng nghiệm thu cho đồ án.

## Nguồn và phạm vi xác minh

| Ưu tiên | Nguồn | Cách dùng |
|---|---|---|
| 1 | PRD đã duyệt, dự kiến `docs/Hoper_English_PRD_v1.0.*` | Xác định phạm vi, ID và tiêu chí nghiệm thu. Tìm đệ quy ngày 03/12/2026 không có kết quả. Nếu nhận nhiều bản, đối chiếu phiên bản và thẩm quyền phê duyệt. |
| 2 | Brand Strategy và quyết định nghiệp vụ được duyệt | Xác định nhận diện, nội dung, quyền và ngoại lệ. Brand Strategy chưa có trong root. ADR chỉ có hiệu lực phê duyệt khi có người duyệt và bằng chứng. |
| 3 | Mã ứng dụng, schema, OpenAPI, client và test evidence cùng phiên bản | Dùng `frontend/`, `backend/`, migration 001–007 và test B1–B8 trong root. Thiếu metadata Git để đối chiếu commit. |
| 4 | A0 và mã roadmap được ghi lại | Mã `MVP-01`–`MVP-09` dùng làm tham chiếu tạm. Dấu vết khảo sát trước giúp tìm file khi có checkout chính thức. |
| 5 | Kế hoạch và thiết kế A1–A4 | Phương án P0 và tiêu chí dự kiến. Dùng để review và xác định các mục cần quyết định. |

Khi nguồn mâu thuẫn, ghi phạm vi và dữ liệu ảnh hưởng, giữ các bản gốc và đưa đến người duyệt. PRD/ADR đã duyệt quyết định yêu cầu đích. Checkout, contract và phép thử của cùng commit quyết định điều gì đã triển khai. [Truy vết](11_REQUIREMENTS_TRACEABILITY.md) · [Tiến độ](13_IMPLEMENTATION_PROGRESS.md) · [ADR](12_ARCHITECTURE_DECISIONS.md)

**Kết luận rà soát bộ tài liệu.** 14 tài liệu cốt lõi dùng được để review kỹ thuật và tái hiện demo B8 bằng dữ liệu giả. Checkout Git, PRD và Brand Strategy là các đầu vào còn thiếu cho M0. Chưa có tệp kiểm kê A0 riêng trong root này. Các quan sát A0 còn lại nằm trong [tiến độ và mục lịch sử](13_IMPLEMENTATION_PROGRESS.md#dấu-vết-khảo-sát-trước--lịch-sử).

## Stack

B1 dùng Next.js App Router và NestJS với TypeScript, npm workspaces, MySQL 8.4 và `mysql2` với SQL ledger. Prisma chỉ là lựa chọn đánh giá theo ADR-04. [Thiết lập](../README.md) · [Kiến trúc](02_SYSTEM_ARCHITECTURE.md) · [Tiêu chuẩn](09_DEVELOPMENT_STANDARDS.md)

## Danh mục và phụ thuộc

| Tệp | Dùng để | Đọc cùng |
|---|---|---|
| [00 · Chỉ mục](00_DOCS_INDEX.md) | Xác định nguồn, thuật ngữ và nơi đọc tiếp | Tiến độ |
| [01 · Kế hoạch](01_PROJECT_PLAN.md) | Chốt phạm vi và giao việc theo M0–M8 | Truy vết, tiến độ |
| [02 · Kiến trúc](02_SYSTEM_ARCHITECTURE.md) | Hiểu ranh giới, luồng dữ liệu và cấu trúc | Quyết định, bảo mật |
| [03 · Cơ sở dữ liệu](03_DATABASE_DESIGN.md) | Thiết kế bảng, khóa, lịch sử và giao dịch | API, triển khai |
| [04 · API](04_API_SPECIFICATION.md) | Xem hợp đồng, DTO, endpoint và lỗi | Dữ liệu, phân quyền |
| [05 · UI/UX](05_UI_UX_DESIGN.md) | Dùng token, component và mẫu màn hình | Sitemap, test |
| [Design System](DESIGN_SYSTEM.md) và [Quy tắc UI/UX](UI_UX_GUIDELINES.md) | Đặc tả thị giác và hành vi hiện hành của workspace | [Audit mẫu](UI_TEMPLATE_AUDIT.md), [kế hoạch](UI_REFACTORING_PLAN.md), [tiến độ](UI_REFACTORING_PROGRESS.md), [kiểm thử](UI_TEST_REPORT.md), [nhật ký](UI_CHANGELOG.md) |
| [Option C](UI_DESIGN_DIRECTION.md) | Định hướng productivity và phạm vi pilot | [Shell](APP_SHELL_SPEC.md), [mô-đun](MODULE_UI_SPEC.md), [component catalog](COMPONENT_CATALOG.md) |
| [06 · Sitemap và luồng](06_SITEMAP_USER_FLOWS.md) | Tìm route, quyền và luồng nghiệp vụ | API, UI/UX |
| [07 · Bảo mật và RBAC](07_AUTH_RBAC_SECURITY.md) | Xác định quyền, phạm vi từng hồ sơ và dữ liệu nhạy cảm | Kiến trúc, API |
| [08 · Kiểm thử](08_TEST_PLAN.md) | Tái tạo từng kịch bản và lưu kết quả | Truy vết, tiến độ |
| [09 · Tiêu chuẩn phát triển](09_DEVELOPMENT_STANDARDS.md) | Rà soát mã và điều kiện hoàn tất | Kiến trúc, kiểm thử |
| [10 · Triển khai](10_DEPLOYMENT_PLAN.md) | Chuẩn bị môi trường, CI/CD và khôi phục | Dữ liệu, bảo mật |
| [11 · Truy vết](11_REQUIREMENTS_TRACEABILITY.md) | Nối yêu cầu với mã, API, dữ liệu, test và milestone | Kế hoạch, kiểm thử |
| [12 · Quyết định kiến trúc](12_ARCHITECTURE_DECISIONS.md) | Theo dõi lựa chọn, lý do và trạng thái duyệt | Kiến trúc, kế hoạch |
| [13 · Tiến độ](13_IMPLEMENTATION_PROGRESS.md) | Phân biệt mã đã có, bằng chứng và việc còn mở | Kế hoạch, kiểm thử |

Các tệp nằm trực tiếp trong `docs/`. Bắt đầu **00 → 13 → 01 → 12 → 11**. Khi chốt hợp đồng, đọc **02 → 03 → 04 → 07**, rồi **05 → 06** để nối UI. Dùng **08 → 09 → 10** cho cách xác minh, review và phát hành.

## Thuật ngữ

| Tên | Nghĩa trong Hoper Hub |
|---|---|
| Lead, TrialBooking | Hồ sơ tuyển sinh, lịch học thử |
| Student, Guardian | Học viên, người giám hộ hoặc phụ huynh |
| Teacher, TeacherAssignment | Giáo viên, phân công giáo viên theo thời gian |
| Program, Level, Class | Chương trình, trình độ thuộc chương trình, lớp học |
| Enrollment, ClassMembership | Lượt ghi danh vào chương trình, thời gian xếp lượt ghi danh vào một lớp |
| ClassSchedule, ClassSession | Quy tắc lịch lặp, buổi học cụ thể |
| Attendance, LessonNote | Điểm danh theo học viên/buổi, ghi chú buổi học |
| Invoice, Payment, PaymentAllocation | Hóa đơn, khoản nhận, số tiền từ khoản nhận được phân bổ vào một hóa đơn |

## Bảo trì

1. Kiểm tra repo và phạm vi yêu cầu trước khi sửa. Ghi nguồn, đường dẫn, ngày và phiên bản cho mỗi phát hiện.
2. Khi đổi hợp đồng, cập nhật API, UI, dữ liệu, phân quyền, kiểm thử và truy vết cùng đợt.
3. Khi quyết định được duyệt, ghi người duyệt, ngày và bằng chứng trong nhật ký. Cập nhật trạng thái theo kết quả kiểm tra.
4. Khi nhận PRD, điền ID nguyên văn vào ma trận và gắn test ID. Ghi đường dẫn bằng chứng tương đối với checkout đã xác nhận cùng commit và kết quả. Dùng liên kết tương đối giữa các tài liệu trong `docs/`.
