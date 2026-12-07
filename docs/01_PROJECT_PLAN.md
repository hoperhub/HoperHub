# Kế hoạch triển khai Hoper Hub

**A1 · Đề xuất để duyệt · 02/12/2026.** M0 còn **BLOCKED**.

## Tầm nhìn và mục tiêu nghiệm thu

Đưa một lớp từ đăng ký học thử đến báo cáo học phí và chuyên cần trong cùng hệ thống. Quản lý cần biết hồ sơ nào cần xử lý, giáo viên cần ghi điểm danh trên điện thoại, tài chính cần truy được số dư đến hóa đơn và khoản thu. Dùng dữ liệu giả lập cho lượt nghiệm thu đầu và thu bằng chứng cho đồ án “Xây dựng hệ thống quản lý Trung tâm Tiếng Anh Online”.

## Căn cứ và giới hạn

Ngày 03/12/2026, workspace có mã Next.js/NestJS, migration 001–007 và bằng chứng local B1–B8. M0 còn **BLOCKED** vì thiếu baseline Git, Brand Strategy và `Hoper_English_PRD_v1.0.*` đã duyệt. M1–M8 ở mức **PARTIAL** cho phát hành. Bảng dưới là phạm vi P0 của kế hoạch. [Chỉ mục nguồn](00_DOCS_INDEX.md) · [Tiến độ hiện tại](13_IMPLEMENTATION_PROGRESS.md#rà-soát-chất-lượng-b8)

`MVP-01`–`MVP-09` là mã roadmap được ghi lại trong ma trận truy vết. Mã yêu cầu PRD gốc đang chờ nguồn. Tại M0, ghi phiên bản và người duyệt, đối chiếu toàn văn từng bản nếu có nhiều bản, trình chủ sản phẩm xử lý điểm mâu thuẫn, sau đó gắn mã gốc và tiêu chí nghiệm thu cho từng yêu cầu. [Ma trận truy vết](11_REQUIREMENTS_TRACEABILITY.md)

## Phạm vi phát hành

| Mô-đun MVP (P0 đề xuất) | Kết quả và mã roadmap | Ghi chú thiết kế và phạm vi |
|---|---|---|
| Website và đăng ký học thử | `MVP-03` · Website `/vi`, `/en`, form trả mã tiếp nhận và tạo Lead. | Form tiếng Việt và API được báo cáo. Bản QA song ngữ có hợp đồng API riêng. |
| Xác thực và phân quyền | `MVP-02` · Đăng nhập, đăng xuất, mời, khóa, đặt lại mật khẩu, quyền theo hồ sơ và audit. | B8 đã kiểm phiên, quyền, khóa và thu hồi. Mời, reset và UI quản trị vẫn dự kiến. |
| CRM và tuyển sinh | `MVP-03`–`MVP-05` · Phân công, tư vấn, đặt học thử, ghi kết quả và chuyển đổi một lần. | Cần kiểm tra lịch sử, yêu cầu lặp, rollback và trùng lịch. |
| Học viên và phụ huynh | `MVP-05` · Hồ sơ, quan hệ nhiều–nhiều, đầu mối liên hệ theo quyền. | Báo cáo có tạo hoặc liên kết khi chuyển đổi. Cần xác minh chỉnh sửa và vòng đời liên kết. |
| Giáo viên | `MVP-06` · Hồ sơ, lịch rảnh, phân công và lịch được giao. | Báo cáo có phân công và dạy thay. Lịch rảnh cần xác nhận phạm vi. |
| Lớp, lịch và điểm danh | `MVP-06`, `MVP-07` · Catalog, xếp và chuyển lớp, lịch lặp, đổi buổi, điểm danh, ghi chú. | Cần kiểm tra sức chứa đồng thời, trùng lịch học thử với lớp và cửa sổ chỉnh sửa. |
| Học phí và thanh toán | `MVP-08` · Bảng phí, hóa đơn có dòng, trả góp, xác nhận và phân bổ. Decimal VND/USD chờ duyệt. | V2 local đã có Decimal và PaymentAllocation. V1 một Payment–một Invoice là ghi nhận lịch sử. Chỉ lập kế hoạch backfill khi tìm được nguồn V1 cần hỗ trợ. |
| Dashboard và báo cáo | `MVP-09` · KPI theo quyền, drill-down và đối chiếu số liệu theo kỳ. | Báo cáo nêu chênh lệch giữa tiền đã ghi nhận và thực thu đã xác nhận. |

- **P0** gồm tám module trên, Foundation (`MVP-01`) và nghiệm thu một lớp giả lập. Nhân viên quản lý hồ sơ Student/Guardian qua Hub.
- **P1** đề xuất Assessment, Coaching, Growth Passport, báo cáo phụ huynh, Challenge Club, thành tích và cổng tự phục vụ cho gia đình.
- **P2** đề xuất tài chính mở rộng, lương, phân tích nâng cao, tự động hóa và tích hợp. Cấu hình pilot kiểm soát phạm vi phát hành tại API, UI và worker. Kiểm tra cả phụ thuộc schema mà P0 sử dụng. [ADR-11](12_ARCHITECTURE_DECISIONS.md#adr-11--kiểm-soát-phạm-vi-phát-hành)

## WBS, phụ thuộc và mốc triển khai

```mermaid
flowchart LR
    M0["M0 · Nguồn và thiết kế"] --> M1["M1 · Nền tảng"]
    M1 --> M2["M2 · Website"]
    M1 --> M4["M4 · Hồ sơ và catalog"]
    M2 --> M3["M3 · CRM và luồng chờ"]
    M3 --> M5["M5 · Ghi danh, lớp và lịch"]
    M4 --> M5
    M5 --> M6["M6 · Học phí"]
    M5 --> M7["M7 · Báo cáo"]
    M6 --> M7
    M7 --> M8["M8 · Nghiệm thu"]
```

Mã M0–M8 là mã WBS cấp mốc. M2 dùng cấu hình chương trình đọc đã duyệt, nên có thể làm song song với M4. M3 nghiệm thu CRM sau khi có intake M2. Phần đặt lịch thử cần dữ liệu Teacher từ baseline đã xác minh hoặc từ M4. Kiểm xung đột giữa hai lịch thử ở M3 và xung đột giữa lịch thử với buổi học ở M5. M5 hoàn tất chuyển đổi khi các domain Student/Guardian và Enrollment/Class sẵn sàng. M6 có thể chuẩn bị hợp đồng sớm, còn nghiệm thu hóa đơn cần Enrollment đã xác minh ở M5.

| Gói WBS và ngày công | Phụ thuộc và công việc | Bàn giao và tiêu chí nghiệm thu |
|---|---|---|
| **M0 · Repository Audit & Architecture** · 1–2 | Chủ dự án cung cấp checkout Git và nguồn đã duyệt. Ghi commit, nhánh, trạng thái Git, manifest, route, schema và test, rồi gắn mã PRD và ghi các quyết định. | Hồ sơ baseline, ma trận P0 theo PRD và backlog được duyệt. Các khoảng trống có owner. |
| **M1 · Foundation** · 3–5 | Sau M0. Xác minh build và CI, cấu hình MySQL test, chuẩn hóa proxy, session, quyền, reset và kiểm soát P0. Kiểm tra hành vi boot trước khi chạy trong môi trường cách ly. | Build tái lập, fixture giả lập, ma trận quyền và kết quả `AUTH-01`, `AUTH-02`. Reset dùng một lần, phiên cũ bị thu hồi, API và worker tuân theo phạm vi pilot. |
| **M2 · Public Website & Trial Registration** · 3–6 | Sau M1 và duyệt Brand Strategy, copy, consent. Gắn locale và URL tương thích, nối form với `POST /api/v1/public/trial-requests`, kiểm tra lỗi và retry. | Hai locale tạo Lead đúng và có mã tiếp nhận. Retry cùng key và payload trả cùng mã, thao tác được trên mobile và bằng bàn phím, staff có quyền thấy Lead. `INTAKE-01`–`INTAKE-03`. |
| **M3 · CRM & Admissions** · 2–4 | Sau M2. Xử lý danh sách, tạo/sửa Lead, phân công, tư vấn, follow-up, pipeline và lịch thử. Dùng hồ sơ Teacher đã xác minh cho phần đặt lịch. Chuẩn bị hợp đồng và luồng chờ chuyển đổi. | Lead từ M2 xuất hiện đúng phạm vi. Từ chối chuyển trạng thái sai và giữ timeline. Chặn lịch thử trùng và giới hạn giáo viên theo phân công. Luồng chờ giữ nguyên trạng thái và chưa tạo Enrollment. `CRM-01`, `TRIAL-01`, `CONVERT-02`. |
| **M4 · Student, Guardian & Teacher Management** · 2–4 | Sau M1. Xây dựng hoặc xác minh quản lý hồ sơ theo trường, liên kết Guardian, hồ sơ Teacher, Program và Level tối thiểu. Bổ sung lịch rảnh nếu thuộc phạm vi đã duyệt. | Directory và catalog sẵn sàng cho tuyển sinh. Một Guardian liên kết nhiều Student và ngược lại, cặp trùng được chặn, teacher chỉ thấy trường được cấp. `PEOPLE-01`. |
| **M5 · Class, Schedule & Attendance** · 3–5 | Sau M3 và M4. Hoàn tất tích hợp chuyển đổi với Enrollment/Class. Xác minh sức chứa, chuyển lớp theo ngày hiệu lực, sinh lịch, dạy thay, điểm danh và ghi chú. | Enrollment truy được về Lead, retry không tạo trùng và lỗi giữa chừng rollback. Ghi đồng thời giữ đúng sức chứa và chính sách xung đột trial/buổi học. Điểm danh và ghi chú hoạt động đúng quyền. `CONVERT-01`, `ENROLL-01`, `SCHED-01`, `ATT-01`, `ATT-02`. |
| **M6 · Tuition & Payments** · 6–10 | Sau M5 và duyệt quy tắc tài chính. Hoàn thiện hóa đơn và khoản thu. Nếu duyệt mô hình Decimal và phân bổ, diễn tập backfill VND và chuyển client theo ADR. | Bàn giao hợp đồng, báo cáo đối soát và kết quả kiểm thử theo phạm vi duyệt. Số dư cũ khớp nguồn. Nếu áp dụng phân bổ, chặn lô lặp, vượt số dư và chéo tiền tệ. `INV-01`, `PAY-01`–`PAY-04` theo phạm vi duyệt. |
| **M7 · Dashboard & Reports** · 2–4 | Sau M5 và M6. Chốt định nghĩa chỉ tiêu, ngày cắt và phạm vi dữ liệu, dùng cùng quy tắc cho tổng hợp và drill-down. | KPI đối chiếu được với dòng nguồn, truy cập theo vai trò, số liệu tách theo tiền tệ được duyệt và client v1 giữ nghĩa cũ trong giai đoạn chuyển. `REPORT-01`, `REPORT-02`. |
| **M8 · Integration, Testing & Documentation** · 4–7 | Sau M7. Chạy CI và hành trình Playwright, kiểm quyền, diễn tập restore, chuẩn bị tài liệu vận hành và bằng chứng đồ án. | Một lớp giả lập đi từ học thử đến báo cáo chuyên cần và học phí. Restore đối soát được với nguồn. Lỗi chặn được xử lý trước nghiệm thu. `E2E-01`, `REC-01` và các ca P0 áp dụng. |

**Ước lượng sơ bộ 26–47 ngày công**, cộng từ M0–M8. Giả định một người quen stack, checkout có phần lớn hành vi đã báo cáo, MySQL test tách biệt, phạm vi tài chính theo hướng đang dự thảo và người phụ trách phản hồi đúng lúc. Thời gian chờ duyệt, làm sạch dữ liệu thật và chuyển ORM toàn hệ thống nằm ngoài ước lượng. Chốt lại dự toán tại M0 nếu checkout hoặc phạm vi khác giả định.

**Ước tính phần còn lại sau B8, chưa duyệt:** 13–24 ngày công nếu dùng lại mã và fixture hiện có. Theo thứ tự M0–M8: 1–2, 2–4, 1–2, 1–2, 1–2, 1–2, 2–3, 1–2 và 3–5 ngày. Tập trung vào baseline, hoàn thiện danh tính, duyệt quy trình/nội dung, đối soát và kiểm thử staging. Ước tính WBS phía trên ghi khối lượng ban đầu. Tính riêng thời gian chờ nguồn, legacy và yêu cầu mới khi đối chiếu PRD.

## Rủi ro và giảm thiểu

- **Checkout và PRD thiếu, QA lệch hợp đồng.** Chủ dự án chốt nguồn tại M0. Kỹ thuật đối chiếu route và SQL trước khi tái sử dụng UI QA. Chủ sản phẩm duyệt nội dung và consent trước M2.
- **Sai quyền hoặc lộ dữ liệu học viên.** Kỹ thuật kiểm thử resource policy và field projection. QA dùng fixture giả lập và kiểm tra quyền giữa hai hồ sơ khác nhau.
- **Trùng hồ sơ, vượt sĩ số hoặc trùng lịch.** Tuyển sinh và học thuật chốt luật nghiệp vụ. Kỹ thuật kiểm thử retry, rollback và ghi đồng thời tại M3–M5.
- **Lệch số dư và KPI.** Tài chính duyệt nghĩa của ngày thu, xác nhận, phân bổ và ngày cắt. Kỹ thuật đối soát theo kỳ và tiền tệ tại M6–M7.
- **Migration hoặc worker thay đổi dữ liệu khi boot.** Vận hành kiểm tra startup tại M1, tách quyền và bước phát hành, rồi diễn tập restore tại M8.

## Definition of Done

Một hạng mục chuyển sang **DONE** khi có yêu cầu đã duyệt, owner, link commit hoặc PR, tiêu chí hành vi và kết quả kiểm thử tái lập trên baseline đã ghi. Lưu kết quả build, typecheck nếu áp dụng, test nghiệp vụ, quyền, lỗi và retry. API, dữ liệu, UI và tài liệu phản ánh cùng hợp đồng. Hạng mục có migration phải có bằng chứng đối soát dữ liệu cũ và phương án khôi phục. Chủ nghiệp vụ xác nhận hành vi ảnh hưởng vận hành. Ghi kết quả và phần còn thiếu vào [tiến độ](13_IMPLEMENTATION_PROGRESS.md).

[Kiểm thử](08_TEST_PLAN.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md) · [Quyết định](12_ARCHITECTURE_DECISIONS.md)
