# Ma trận truy vết yêu cầu Hoper Hub

## Đối chiếu sau rà soát B8

- `E2E-01`, `REPORT-01`, phần local của `REPORT-02`, `RBAC-01` và `RBAC-02`: chạy lại đạt trên MySQL cách ly. [Smoke liên thông](../backend/test/journey-smoke.mjs) đối chiếu từ Lead tới Payment/Allocation; [unit ngày cắt](../backend/test/reporting-rules.test.mjs) và [smoke báo cáo](../backend/test/reporting-smoke.mjs) kiểm cận ngày và VND/USD sau sửa.
- Phần local của `A11Y-01` và `BASE-01`: kiểm focus/Enter, reflow, lỗi/rỗng qua trình duyệt, build/type/unit và migration lặp. Không nâng ca đầy đủ lên PASSED; lint chưa có, không có PRD/Git baseline, và chưa chạy CI/staging hay diễn tập restore production.

[Nhật ký lượt rà soát](13_IMPLEMENTATION_PROGRESS.md#rà-soát-chất-lượng-b8)

## Bằng chứng B8 cho M8

| Roadmap tạm | Xác minh tại B8 | Chưa hoàn tất |
|---|---|---|
| `MVP-01`, `MVP-02` | Type/build, migration/restore local, login/logout, scope, thu hồi phiên khi khóa, CSRF và audit qua HTTP smoke. | Không có Git/CI baseline, invite/reset, mail, staging hoặc restore production. |
| `MVP-03`, `MVP-04` | Browser vi/en gửi yêu cầu thật; Lead website nối với phân công, tư vấn, Trial và kết quả qua cùng ID. | Intake chỉ được mở trong demo local; chưa có nội dung/consent đã duyệt cho intake thật. |
| `MVP-05`–`MVP-07` | Conversion sang Student/Guardian và Enrollment, lịch Teacher, chuyên cần và ghi chú lưu thật, kiểm quyền và lịch sử. | Chưa duyệt PRD và chưa hoàn tất accessibility trên toàn bộ màn hình. |
| `MVP-08`, `MVP-09` | Invoice, Payment/Allocation V2 và báo cáo đối soát nguồn, tách tiền tệ, kiểm quyền Finance. | Không có legacy V1 để thử backfill/đối sánh; chưa chạy tải và staging. |

`E2E-01` đạt cho luồng P0 hiện có với dữ liệu giả, gồm trình duyệt ở các bước chính và API cho các bước trung gian. Chỉ `REC-01` local được chạy, không ký nghiệm thu phát hành. [Kết quả chi tiết](08_TEST_PLAN.md#kết-quả-thực-thi-b8) · [Kịch bản tái lập](../backend/test/journey-smoke.mjs)
## Bằng chứng B7 cho M7

| Mã tạm | Ca kiểm local | Bằng chứng |
|---|---|---|
| `MVP-09` · Tính KPI | `REPORT-01` và quy tắc ngày/tỷ lệ: Lead qua nửa đêm Việt Nam, chuyển đổi sau ghi danh thực, không đếm trùng Student, xác nhận và phân bổ trước/sau cutoff, tách Decimal VND/USD. | [Unit](../backend/test/reporting-rules.test.mjs) và [smoke](../backend/test/reporting-smoke.mjs). |
| `MVP-09` · Quyền và hàng nguồn | Phần local của `REPORT-02`, `RBAC-01`, `RBAC-02`: sáu biến thể Dashboard, chọn section, chặn Finance trái quyền, đối chiếu scope của Tuyển sinh và Giáo viên đến bản ghi. | [Smoke](../backend/test/reporting-smoke.mjs), [API](04_API_SPECIFICATION.md#định-nghĩa-kpi-áp-dụng-ở-b7) và [tiến độ B7](13_IMPLEMENTATION_PROGRESS.md#b7--dashboard-và-báo-cáo). |

Chưa xác nhận hợp đồng báo cáo V1 bên ngoài root, toàn bộ E2E phát hành hoặc phục hồi dữ liệu.

## Bằng chứng B6 cho M6

| Mã tạm | Ca kiểm local | Bằng chứng |
|---|---|---|
| `MVP-08` · Hóa đơn và khoản thu | `UNIT-02`, `INV-01`, `PAY-01`–`PAY-03` và phần quyền tài chính của `RBAC-02`: Decimal, lập/phát hành, giảm giá, thực thu, công nợ, phân bổ nguyên tử, retry và cạnh tranh. | [Unit](../backend/test/finance-money.test.mjs), [smoke](../backend/test/finance-smoke.mjs) và [migration](../backend/mysql/007-finance.sql). |
| `MVP-08` · Migration/phát hành | Kiểm upgrade từ B5 và chạy lại migration. `PAY-04` chưa chạy vì không có hóa đơn/khoản thu V1 trong root; không đánh dấu đạt cho legacy hoặc toàn bộ `E2E-01`. | [Tiến độ B6](13_IMPLEMENTATION_PROGRESS.md#b6--học-phí-và-khoản-thu-thủ-công). |

## Bằng chứng B5 cho M5

| Mã tạm | Đối chiếu local | Bằng chứng |
|---|---|---|
| `MVP-05` | `CONVERT-01`, `ENROLL-01`: rollback khi đầy lớp, retry cùng kết quả, liên kết Lead/Student/Guardian/Enrollment và lịch sử xếp lớp. | [Smoke B5](../backend/test/academic-smoke.mjs) và [migration](../backend/mysql/006-academic.sql). |
| `MVP-06`, `MVP-07` | `SCHED-01`, `ATT-01`, `ATT-02`, phần B5 của `RBAC-01`: phạm vi Teacher, trùng lịch, sinh lịch, học bù, audit và version. | [Smoke B5](../backend/test/academic-smoke.mjs), [unit UTC](../backend/test/academic-time.test.mjs) và E2E trình duyệt Teacher 390 px. |

Các ca đạt theo phạm vi local đã chạy, không thay cho nghiệm thu PRD hoặc toàn bộ `E2E-01` xuyên học phí/báo cáo. [Tiến độ B5](13_IMPLEMENTATION_PROGRESS.md#b5--lớp-học-lịch-và-điểm-danh)

**02/12/2026.** Đã bắt đầu nền tảng B1 tự phát triển trong root. PRD gốc `docs/Hoper_English_PRD_v1.0.*` vẫn chưa có. **0 ID PRD được xác nhận.** Các mã `MVP-01`–`MVP-09` là tham chiếu roadmap tạm thời. [Nguồn](00_DOCS_INDEX.md) · [Tiến độ](13_IMPLEMENTATION_PROGRESS.md)

## Yêu cầu PRD đã xác nhận

Chưa có dòng được xác minh. Khi nhận tài liệu đã duyệt, lập một dòng cho từng ID P0 nguyên văn. Ghi trang hoặc mục trong PRD, module, trang UI, endpoint và version, thực thể, mốc, test ID, trạng thái và đường dẫn bằng chứng theo commit. Tách một ID thành các hàng con nếu tiêu chí cần kiểm thử riêng, giữ nguyên ID PRD cho mọi hàng con.

## Tham chiếu P0 tạm thời

Các cột UI, API, dữ liệu mô tả thiết kế A1–A3. V1 là `/api/v1`, V2 là `/api/v2`, và V2 tài chính và báo cáo đã có code và bằng chứng local. Phát hành và cutover V1 nếu có vẫn chờ phê duyệt. Danh sách endpoint tiêu biểu theo hành trình. [Kế hoạch](01_PROJECT_PLAN.md) · [Sitemap](06_SITEMAP_USER_FLOWS.md) · [API](04_API_SPECIFICATION.md) · [Dữ liệu](03_DATABASE_DESIGN.md) · [Test](08_TEST_PLAN.md)

| PRD gốc | Roadmap tạm | Module | Hành vi cần kiểm | Trang đích | API | Thực thể | Mốc | Test ID | Xác minh |
|---|---|---|---|---|---|---|---|---|---|
| Chờ nguồn | `MVP-01` | Foundation | Build, fixture, proxy, kiểm tra phase và khôi phục | Next.js shell, probe chỉ dành cho vận hành | `V1 GET /health/live`, `V1 GET /health/ready` | Session, AuditLog, SQL ledger hạ tầng | M0 → M1, M8 | `BASE-01`, `API-01`, `REG-01`, `RELEASE-01`, `REC-01` | PARTIAL. Build, typecheck và proxy đã kiểm. |
| Chờ nguồn | `MVP-02` | Authentication & Role Management | Login, invite, reset, revoke, role và audit | `/login`, `/invite`, `/forgot-password`, `/reset-password`, `/hub/admin/users`, `/hub/admin/audit` | `V1 POST /auth/login`, `V1 POST /auth/accept-invite`, `V1 GET /auth/csrf`, `V1 POST /auth/password-reset/request`, `V1 POST /auth/password-reset/complete`, `V1 PATCH /users/{id}`, `V1 GET /audit` | User, Role, UserRole, Permission, RolePermission, Session, Invite, PasswordReset, AuditLog | M1 | `AUTH-01`, `AUTH-02`, `API-01`, `RBAC-01`, `RBAC-02`, `A11Y-01`, `RELEASE-01` | PARTIAL. Smoke đạt cho login/logout, guard, khóa/mở khóa, bảo vệ Admin cuối, thu hồi phiên và audit giới hạn. Invite/reset và UI quản trị còn mở. |
| Chờ nguồn | `MVP-03` | Public Website & Trial Registration và CRM & Admissions | Website vi/en, consent, tiếp nhận và hàng đợi Lead | `/[locale]/trial`, `/hub/leads`, `/hub/leads/[id]` | `V1 GET /public/config`, `V1 POST /public/trial-requests`, `V1 GET/POST /leads`, `V1 PATCH /leads/{id}` | Program, Lead, LeadEvent, khóa replay | M2 → M3 | `API-01`, `RBAC-01`, `INTAKE-01`, `INTAKE-02`, `INTAKE-03`, `CRM-01`, `A11Y-01`, `REG-01`, `E2E-01` | PARTIAL. Website, intake và CRM kiểm đạt local; chưa nghiệm thu phát hành. |
| Chờ nguồn | `MVP-04` | CRM & Admissions | Đặt thử, đổi giờ, ghi kết quả và kiểm tra trùng lịch | `/hub/trials`, `/hub/trials/[id]`, `/teacher/trials`, `/teacher/trials/[id]` | `V1 POST /trials`, `V1 GET /trials`, `V1 GET /trials/{id}`, `V1 PATCH /trials/{id}` | TrialBooking, Teacher, Lead, ClassSession | M3, M5 | `UNIT-01`, `TRIAL-01`, `SCHED-01`, `E2E-01` | PARTIAL. Lịch thử và quyền kiểm đạt local; kiểm với ClassSession thuộc B5. |
| Chờ nguồn | `MVP-05` | Student & Parent và CRM & Admissions | Chuyển Lead thành một Enrollment, quản lý hồ sơ và người giám hộ | `/hub/students/[id]`, `/hub/parents/[id]`, `/hub/leads/[id]`, `/hub/enrollments` | `V1 GET /students/{id}`, `V1 GET /guardians/{id}`, `V1 POST /students/{id}/guardians`, `V1 POST /students/{id}/guardians/{guardian_id}/end`, `V1 POST /leads/{id}/convert`, `V1 GET /enrollments` | Student, Guardian, StudentGuardian, Enrollment, LeadEvent | M3 luồng chờ, M4 hồ sơ, M5 tích hợp | `RBAC-01`, `CONVERT-01`, `CONVERT-02`, `PEOPLE-01`, `ENROLL-01`, `E2E-01` | PARTIAL. B4/B5 đạt local cho liên kết hồ sơ, rollback và ghi danh. |
| Chờ nguồn | `MVP-06` | Teacher và Class/Schedule/Attendance | Hồ sơ giáo viên, lịch rảnh, catalog, phân công và xếp lớp | `/hub/teachers/[id]`, `/hub/catalog`, `/hub/classes/[id]`, `/hub/enrollments` | `V1 GET /teachers`, `V1 PUT /teachers/{id}/availability`, `V1 GET /programs`, `V1 GET /catalog/levels`, `V1 POST /classes/{id}/assignments`, `V1 POST /enrollments/{id}/place` | Teacher, TeacherAvailability, Program, Level, Class, TeacherAssignment, Enrollment, ClassMembership | M4, M5 | `RBAC-01`, `PEOPLE-01`, `TEACH-01`, `CATALOG-01`, `ENROLL-01`, `E2E-01` | PARTIAL. Hồ sơ, lịch rảnh, catalog và xếp lớp đã kiểm local. |
| Chờ nguồn | `MVP-07` | Class/Schedule/Attendance | Tạo chuỗi/buổi, chỉnh một buổi, điểm danh và ghi chú | `/hub/schedule`, `/hub/schedule/[id]`, `/teacher/schedule/[id]` | `V1 POST /sessions`, `V1 POST /sessions/{id}/reschedule`, `V1 PUT /sessions/{id}/attendance`, `V1 PUT /sessions/{id}/lesson-log` | ClassSchedule, ClassSession, Attendance, LessonNote, SessionChange, LessonRevision | M5 | `UNIT-01`, `RBAC-01`, `SCHED-01`, `ATT-01`, `ATT-02`, `A11Y-01`, `E2E-01` | PARTIAL. Lịch, điểm danh và ghi chú đã kiểm local. |
| Chờ nguồn | `MVP-08` | Tuition & Payments | Bảng phí, hóa đơn, Decimal và phân bổ thủ công V2 | `/hub/tuition-plans`, `/hub/invoices/[id]`, `/hub/payments`, `/hub/payments/[id]` | `V2 POST /tuition-plans`, `V2 POST /invoices`, `V2 POST /invoices/{id}/issue`, `V2 POST /payments/{id}/confirm`, `V2 POST /payments/{id}/allocations` | TuitionPlan, Enrollment, Invoice, InvoiceItem, Payment, PaymentAllocation | M6 | `UNIT-02`, `RBAC-02`, `INV-01`, `PAY-01`, `PAY-02`, `PAY-03`, `PAY-04`, `A11Y-01`, `REG-01`, `E2E-01` | PARTIAL. Chức năng V2 kiểm đạt local; legacy và phát hành còn mở. |
| Chờ nguồn | `MVP-09` | Dashboard & Reports | Tổng hợp, drill-down theo role, đối soát và pilot | `/hub`, `/teacher`, `/hub/reports` | `V2 GET /dashboard`, `V2 GET /reports` | User, Lead, Trial, Student, Enrollment, ClassSession, Invoice, Payment, PaymentAllocation | M7, M8 | `UNIT-02`, `RBAC-01`, `RBAC-02`, `REPORT-01`, `REPORT-02`, `REG-01`, `E2E-01`, `REC-01` | PARTIAL. V2 kiểm đạt local; legacy/pilot còn mở. |

## Quy tắc xác minh

1. Chốt phiên bản PRD có phê duyệt và baseline Git. So từng yêu cầu P0 với các hàng tạm. Ghi cả phần mới, phần bị loại và phần xung đột để người có thẩm quyền quyết định.
2. Kiểm tra hai chiều. Mỗi ID P0 có ít nhất một tiêu chí kiểm và bằng chứng thực thi khi hoàn tất. Mỗi test P0 ghi ID PRD khi đã có. Ghi lý do nếu không áp dụng UI hay DB cho yêu cầu nền tảng.
3. Dùng bằng chứng local B8 để xác định phần đã chạy. `PARTIAL` gồm mã và ca local hiện có. Bao phủ PRD và nghiệm thu phát hành vẫn `BLOCKED`. [Tiến độ](13_IMPLEMENTATION_PROGRESS.md#rà-soát-chất-lượng-b8)
4. Các phạm vi chờ chốt gồm consent vi/en, quyền record/field, quan hệ Guardian, cửa sổ chuyên cần, USD/phân bổ, kỳ và KPI. Quyết định và owner vào [ADR](12_ARCHITECTURE_DECISIONS.md). Sửa route, DTO, quyền và test liên quan sau khi duyệt.

**Đọc trạng thái theo phiên bản.** Các bảng `BLOCKED` trong mục kiểm kê lịch sử B1–B4 ghi tình trạng trước khi có mã. Dùng cột xác minh trong bảng P0 tạm thời và bằng chứng B8 ở đầu tệp để đọc trạng thái hiện tại.

## Bằng chứng B1 cho M1

**03/12/2026.** `MVP-01`: build, typecheck, startup, kết nối TLS, migration/seed chạy lại, readiness và proxy đạt trên fixture local. `MVP-02`: 3/3 unit test và HTTP smoke đạt cho phần đăng nhập của `AUTH-01`, phần Foundation của `RBAC-01` và kiểm tra DTO/OpenAPI của `API-01`. [Smoke](../backend/test/http-smoke.mjs) · [Migration audit](../backend/mysql/002-identity-audit.sql) · [Kết quả](13_IMPLEMENTATION_PROGRESS.md#bằng-chứng-nền-tảng-mới). Đây không phải kết quả cho toàn bộ các ca thiết kế; `AUTH-02` chưa chạy và chưa có ID PRD.

Nền tảng tự phát triển đã kiểm build, migration/seed lặp, login/logout và RBAC cơ bản trên MySQL thử nghiệm. Các ca đầy đủ có invite/reset vẫn chưa hoàn tất. [Bằng chứng mới](13_IMPLEMENTATION_PROGRESS.md#bằng-chứng-nền-tảng-mới) Bảng sau lưu kết quả của lần kiểm tra trước khi có mã.

| Tham chiếu | Xác minh | Bằng chứng và ca chưa chạy |
|---|---|---|
| `MVP-01` · Foundation | BLOCKED | Root chỉ có tài liệu, thiếu Git checkout, package scripts, schema và cấu hình MySQL test. Node và npm có sẵn, Docker engine chưa kết nối được. `BASE-01`, `API-01` và `RELEASE-01` còn `NOT_RUN`. |
| `MVP-02` · Authentication & Role Management | BLOCKED | Thiếu mã auth, guard và layout để xác minh. `AUTH-01`, `AUTH-02` và `RBAC-01` còn `NOT_RUN`. |

B1 chưa xác nhận ID PRD gốc. [Kết quả kiểm tra và điều kiện kiểm chứng](13_IMPLEMENTATION_PROGRESS.md#kiểm-tra-b1)

## Bằng chứng B2 cho M2

**03/12/2026 · `MVP-03`: kiểm đạt local cho website và intake, không gồm CRM.** [Smoke](../backend/test/public-intake-smoke.mjs) kiểm phần route và Lead của `INTAKE-01`, replay đồng thời và contact dùng chung của `INTAKE-02`, DTO/consent/429 của `INTAKE-03`. Kiểm trình duyệt 390 px, focus lỗi, retry và receipt qua form. Staff không có màn hình xem Lead ở B2; phần CRM của `INTAKE-01` chờ B3. PRD, thương hiệu và consent thật chưa có. [Tiến độ B2](13_IMPLEMENTATION_PROGRESS.md#b2--website-công-khai-và-đăng-ký-học-thử)

Bảng dưới lưu lần kiểm kê cũ trước khi có mã B2.

| Tham chiếu tạm | Phạm vi B2 | Xác minh | Ca nghiệm thu |
|---|---|---|---|
| `MVP-03` · Website và đăng ký học thử | Home, About, Programs, Program Details, HOPER Method, Learning Experience, Teachers, Trial và Contact. Luồng đề xuất dùng `V1 GET /public/config` và `V1 POST /public/trial-requests` để tạo Lead và xử lý idempotency. | BLOCKED. Root chỉ có tài liệu. Thiếu checkout, ID PRD, Brand Strategy và nội dung/consent đã duyệt. Chưa có bằng chứng HTML, API hay bản ghi MySQL. | `INTAKE-01`, `INTAKE-02`, `INTAKE-03` và phần public của `A11Y-01`, `REG-01` đều `NOT_RUN`. |

`MVP-03` cũng tham chiếu hàng đợi Lead ở M3. Bằng chứng B2 chỉ áp dụng cho website và intake. [Kiểm tra B2](13_IMPLEMENTATION_PROGRESS.md#kiểm-tra-b2) · [Sitemap](06_SITEMAP_USER_FLOWS.md)

## Bằng chứng B3 cho M3

**03/12/2026.** [Smoke B3](../backend/test/admissions-smoke.mjs) đạt cho `CRM-01`, `TRIAL-01`, `CONVERT-02` và các ca phân quyền/DTO thuộc scope B3, trên MySQL cách ly qua proxy Next.js. Browser xác minh Manager đọc Lead M2, thấy lịch được lọc và ghi lịch sử. `CONVERT-01` và `SCHED-01` không chạy ở B3. [Tiến độ](13_IMPLEMENTATION_PROGRESS.md#b3--crm-và-tuyển-sinh)

Bảng dưới là kết quả kiểm kê lịch sử trước khi có mã B3.

| Tham chiếu tạm | Phạm vi B3 | Xác minh | Ca nghiệm thu |
|---|---|---|---|
| `MVP-03` · CRM | Lead từ M2, tạo/sửa nội bộ, tìm lọc, phân trang, phân công, follow-up và lịch sử pipeline. | BLOCKED. Workspace chỉ có tài liệu. Chưa có handler, schema hay M2 Lead để kiểm. | `CRM-01` và phần CRM của `RBAC-01`, `API-01` còn NOT_RUN. |
| `MVP-04` · Trial Booking | Đặt/đổi lịch, kiểm xung đột giữa các TrialBooking cùng giáo viên, ghi tham dự/kết quả/phản hồi. | BLOCKED. Chưa có mã lịch thử hoặc nguồn hồ sơ Teacher đã xác minh. | `TRIAL-01`, `UNIT-01` còn NOT_RUN ở B3. `SCHED-01` kiểm xung đột TrialBooking với ClassSession tại B5. |
| `MVP-05` · Chuyển đổi | Hợp đồng và luồng chờ ở B3. Tích hợp hồ sơ Student/Guardian và Enrollment/Class ở B5 khi B4 đã sẵn sàng. | BLOCKED. Chưa có handler và domain thật để kiểm. | `CONVERT-02` kiểm luồng chờ tại B3. `CONVERT-01` kiểm giao dịch tạo Enrollment thật ở B5. Cả hai còn NOT_RUN. |

Chưa có ID PRD gốc. [Kiểm tra B3](13_IMPLEMENTATION_PROGRESS.md#kiểm-tra-b3) · [Kế hoạch kiểm thử](08_TEST_PLAN.md)

## Bằng chứng B4 cho M4

**03/12/2026.** [Smoke B4](../backend/test/people-smoke.mjs) đạt cho `PEOPLE-01`, `TEACH-01` và phần People của `RBAC-01`; kiểm trực tiếp MySQL cho rollback, replay đồng thời, giữ ID và quan hệ sau archive và không có bảng Enrollment/Class. `MVP-05` và `MVP-06` đạt phần B4 local; `CONVERT-01`, phân công lớp, roster và lịch sử Enrollment chưa chạy vì thuộc B5. [Tiến độ](13_IMPLEMENTATION_PROGRESS.md#b4--danh-bạ-và-liên-kết-hồ-sơ)

Bảng dưới là kết quả kiểm kê lịch sử trước khi có mã B4.

| Tham chiếu tạm | Tiêu chí B4 | Xác minh |
|---|---|---|
| `MVP-05` · Student/Guardian | CRUD không xóa cứng, tìm kiếm theo scope, Student status/level, Guardian contact, quan hệ nhiều-nhiều với primary contact và xác minh; giữ tham chiếu Enrollment lịch sử. | BLOCKED; `PEOPLE-01` và phần People của `RBAC-01` chưa chạy. Kiểm thêm truy cập chéo hồ sơ, kể cả qua tìm kiếm, tổng số và quan hệ. |
| `MVP-05` · CRM | Tạo hoặc liên kết Student/Guardian trong một giao dịch; kiểm retry/đồng thời, rollback và không ghi đè hồ sơ có sẵn. | BLOCKED; kiểm thử giao dịch hồ sơ B4 chưa chạy. `CONVERT-02` là ca chờ B3; `CONVERT-01` vẫn cần Enrollment thật ở M5. |
| `MVP-06` · Teacher | CRUD hồ sơ, account link, status, skills, availability và tham chiếu hồ sơ cho phân công ở M5. | BLOCKED; `TEACH-01` và phần Teacher của `RBAC-01` chưa chạy. |

Chưa xác nhận ID PRD gốc. Không có bằng chứng build, test runtime, migration hoặc UI. [Kiểm tra B4](13_IMPLEMENTATION_PROGRESS.md#kiểm-tra-b4)
