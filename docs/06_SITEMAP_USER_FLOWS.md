# 06 · Sitemap và luồng sử dụng

**Thiết kế A3 và đối chiếu B8 · 03/12/2026.** PRD và Brand Strategy chưa có. Bảng phân biệt route local với route còn đề xuất. Hợp đồng triển khai xem tại API. [Kế hoạch](01_PROJECT_PLAN.md) · [API](04_API_SPECIFICATION.md) · [RBAC](07_AUTH_RBAC_SECURITY.md)

## Quy ước

- Route UI dùng segment Next.js `[locale]`, `[slug]`, `[id]`. Locale nhận `vi` và `en`. **V1** là `/api/v1` cho nghiệp vụ lõi. Tài chính, Dashboard và Reports hiện dùng **V2** (`/api/v2`). Chưa xác minh hợp đồng legacy cho các nhóm V2.
- **A** là Technical Admin, **M** là Manager/Founder, **L** là Academic Lead, **O** là Admissions, **F** là Finance, **T** là Teacher. **P/S** là Parent/Student ở P1 dự kiến. Trang nội bộ cần session. Các quyền ghi chỉ kích hoạt cho actor có grant, scope phù hợp và tài nguyên ở trạng thái cho phép.
- Route chi tiết luôn có thể mở độc lập. Panel cạnh danh sách ở màn rộng giữ cùng URL và dùng đúng projection. Phân biệt session hết hạn với thiếu quyền. Redirect về login chỉ giữ đường dẫn nội bộ hợp lệ, bỏ token, thông tin liên hệ và tham số nhạy cảm. Mọi thao tác ghi dùng lớp xác thực và CSRF ở A2. [UI/UX](05_UI_UX_DESIGN.md)

## Điều hướng theo vai trò

| Người dùng | Trang vào | Các nhóm điều hướng P0 |
|---|---|---|
| Public | `/[locale]` | Trang chủ, Chương trình, Về Hoper, Phương pháp, Trải nghiệm, Giáo viên, Học thử, Liên hệ. Footer có Quyền riêng tư và Đăng nhập. Đổi ngôn ngữ giữ path tương ứng khi có bản dịch. |
| A | `/hub` | Tổng quan danh tính, Tài khoản, Audit. |
| M | `/hub` | Tổng quan, Lead, Lịch thử, Học viên, Phụ huynh, Giáo viên, Catalog, Ghi danh, Lớp, Lịch, Hóa đơn, Khoản thu, Báo cáo. Bảng phí hiện khi V2 bật. |
| L | `/hub` | Tổng quan học thuật, Lịch thử chỉ đọc, Học viên theo projection học thuật, Giáo viên, Catalog, Ghi danh, Lớp, Lịch, Báo cáo học thuật. |
| O | `/hub` | Tổng quan tuyển sinh, Lead được giao, Lịch thử, Học viên, Phụ huynh, Giáo viên với projection đặt lịch, Ghi danh, Lớp, Báo cáo tuyển sinh. |
| F | `/hub` | Tổng quan tài chính, Hóa đơn, Khoản thu, Báo cáo tài chính. Bảng phí hiện khi V2 bật. Enrollment và Program dùng trong form theo projection được cấp. |
| T | `/teacher` | Tổng quan, Lịch, Lớp, Học thử trong phạm vi phân công. Giáo viên dạy thay mở trực tiếp buổi được giao. |
| P/S | Dự kiến P1 | Navigation portal chỉ bật sau khi duyệt quyền và kiểm tra liên kết hồ sơ. |

### Điều hướng dùng chung và URL tương thích

| Route / lối vào | Đích và hành vi | Hợp đồng và dữ liệu |
|---|---|---|
| `/` | Chuyển `/vi` theo mặc định đề xuất. | Redirect Next.js. |
| `/chuong-trinh` | Chuyển `/vi/programs`. | Redirect Next.js. |
| `/dang-ky-hoc-thu`, `/trial` | Chuyển `/vi/trial`, chỉ giữ program hợp lệ. | Redirect Next.js và kiểm tra Program đã công bố tại form. |
| `/hub/schedule?incomplete=true` | Alias bộ lọc cho buổi chưa hoàn tất, cùng quyền như trang lịch. | `V1 GET /sessions` với `incomplete`, ClassSession. |
| Header riêng tư | Đọc actor, lấy CSRF token cho browser write, đăng xuất và quay về login. | `V1 GET /auth/me`, `V1 GET /auth/csrf`, `V1 POST /auth/logout`. User, Session. |
| URL ngoài scope hoặc thiếu tài nguyên | Hiển thị 403 hoặc 404 theo policy A2 và lối quay về vùng người dùng được cấp. | Lỗi API tương ứng. Không hiển thị tên/ID ngoài scope. |

## Danh mục màn hình P0

Mỗi dòng trỏ tới màn hình cùng route trong [UI/UX A3](05_UI_UX_DESIGN.md). Trang tĩnh dùng nội dung được duyệt. Entity ở bảng là nguồn nghiệp vụ hoặc tham chiếu, UI chỉ nhận DTO và các trường được cấp.

### Public

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/[locale]` | Public | Đưa khách tới chương trình phù hợp | `V1 GET /public/config` | Program |
| `/[locale]/about` | Public | Giới thiệu Hoper | Nội dung tĩnh đã duyệt | Nội dung thương hiệu |
| `/[locale]/hoper-method` | Public | Giải thích phương pháp học | Nội dung tĩnh đã duyệt | Nội dung phương pháp |
| `/[locale]/learning-experience` | Public | Cho khách hiểu hành trình học | `V1 GET /public/config` (gợi ý) | Program |
| `/[locale]/programs` | Public | So sánh chương trình đã công bố | `V1 GET /public/config` | Program |
| `/[locale]/programs/[slug]` | Public | Hiểu một chương trình trước khi đăng ký | `V1 GET /public/config` | Program |
| `/[locale]/teachers` | Public | Xem đội ngũ được công bố | Nội dung tĩnh đã duyệt | Hồ sơ công khai tham chiếu Teacher |
| `/[locale]/contact` | Public | Tìm đúng kênh liên hệ | Nội dung tĩnh đã duyệt | Nội dung liên hệ |
| `/[locale]/privacy` | Public | Đọc cách xử lý dữ liệu trước khi đồng ý | Nội dung tĩnh đã duyệt, `V1 GET /public/config` để đối chiếu phiên bản | Lead (consent_version) |
| `/[locale]/trial` | Public | Gửi đăng ký và nhận mã | `V1 GET /public/config`, `V1 POST /public/trial-requests` | Program, Lead, IdempotencyRecord |

### Auth

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/login` | Public, người có phiên hết hạn | Vào workspace phù hợp với role | `V1 POST /auth/login`, `V1 GET /auth/me` | User, Session |
| `/invite` · đề xuất | Người giữ token Invite | Kích hoạt tài khoản được mời | `V1 POST /auth/accept-invite` | Invite, User |
| `/forgot-password` · đề xuất | Public | Yêu cầu liên kết khôi phục | `V1 POST /auth/password-reset/request` | PasswordReset, User |
| `/reset-password` · đề xuất | Người giữ token PasswordReset | Đặt mật khẩu mới và đăng nhập lại | `V1 POST /auth/password-reset/complete` | PasswordReset, User, Session |

### Admin và tổng quan

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/hub` | A/M/L/O/F, dashboard.read | Ưu tiên việc theo vai trò | `V2 GET /dashboard` | User, Lead, Enrollment, Attendance, Invoice, Payment theo role |
| `/hub/admin/users` · đề xuất | A, identity.admin | Quản lý tài khoản và vai trò | `V1 GET /users`, `V1 POST /users`, `V1 PATCH /users/{id}` | User, Role, UserRole, Permission, Invite, Session |
| `/hub/admin/audit` · đề xuất | A, audit.read | Tra cứu hành động đã ghi | `V1 GET /audit` | AuditLog, User |

### Tuyển sinh

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/hub/leads` | M/O, lead.read | Xem hàng đợi theo scope | `V1 GET /leads` | Lead, Program |
| `/hub/leads/[id]` | M/O, ghi theo `lead.manage`, `lead.assign` hoặc `admission.convert` và scope | Xử lý Lead. Chuyển đổi B5 có thể tạo ghi danh và xếp lớp trong một giao dịch. | `V1 GET /leads/{id}`, `V1 GET /admissions/options`, `V1 PATCH /leads/{id}`, `V1 POST /leads/{id}/convert` | Lead, LeadEvent, Enrollment, ClassMembership, Student, Guardian |
| `/hub/trials` | M/L/O, trial.read; đặt thử M/O có trial.manage | Xem và đặt lịch thử | `V1 GET /trials`, `V1 POST /trials`, `V1 GET /teachers` (M/O khi đặt) | TrialBooking, Teacher, Lead |
| `/hub/trials/[id]` | M/L/O, trial.read; ghi M/O có trial.manage | Ghi kết quả hoặc đổi buổi | `V1 GET /trials/{id}`, `V1 PATCH /trials/{id}`, `V1 GET /teachers` (khi cần chọn lại) | TrialBooking, Teacher, Lead |

### Danh bạ

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/hub/students` | M/L/O, student.read | Tìm hồ sơ trong phạm vi | `V1 GET /students` | Student |
| `/hub/students/[id]` | M/L/O, student.read; M/O ghi theo quyền | Chăm sóc hồ sơ học viên và tra ghi danh | `V1 GET /students/{id}`, `V1 GET /enrollments`, `V1 GET /guardians` (chọn có quyền), `V1 PATCH /students/{id}`, `V1 POST /students/{id}/guardians`, `V1 POST /students/{id}/guardians/{guardian_id}/end` | Student, Guardian, StudentGuardian, Enrollment |
| `/hub/parents` | M/O, guardian.read | Tìm người giám hộ theo scope | `V1 GET /guardians` | Guardian |
| `/hub/parents/[id]` | M/O, guardian.read; sửa theo guardian.manage | Kiểm tra và cập nhật liên hệ | `V1 GET /guardians/{id}`, `V1 PATCH /guardians/{id}` | Guardian, StudentGuardian, Student |
| `/hub/teachers` | M/L/O, teacher.read; tạo M/L có teacher.manage | Tra giáo viên và tạo hồ sơ | `V1 GET /teachers`, `V1 POST /teachers` | Teacher, User |
| `/hub/teachers/[id]` | M/L/O, teacher.read; sửa M/L có teacher.manage | Quản lý hồ sơ và lịch rảnh | `V1 GET /teachers/{id}`, `V1 PATCH /teachers/{id}`, `V1 GET /teachers/{id}/availability`, `V1 PUT /teachers/{id}/availability` | Teacher, TeacherAvailability |
| `/hub/catalog` | M/L, catalog.read và catalog.manage cho ghi | Quản lý Program và Level | `V1 GET /programs`, `V1 POST /programs`, `V1 PATCH /programs/{id}`, `V1 GET /catalog/levels`, `V1 POST /levels`, `V1 PATCH /levels/{id}` | Program, Level |

### Học vụ

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/hub/enrollments` | M/L/O, enrollment.read; xếp theo enrollment.place | Theo dõi ghi danh và tiếp tục xếp lớp | `V1 GET /enrollments`, `V1 GET /classes`, `V1 POST /enrollments/{id}/place` | Enrollment, Class, ClassMembership |
| `/hub/classes` | M/L/O, class.read; tạo M/L có class.manage | Tìm và tạo lớp theo chương trình | `V1 GET /classes`, `V1 POST /classes`, `V1 GET /programs`, `V1 GET /catalog/levels` | Class, Program, Level |
| `/hub/classes/[id]` | M/L/O, class.read; thao tác theo class.manage, enrollment.place hoặc schedule.manage | Điều hành lớp và roster | `V1 GET /classes/{id}`, `V1 PATCH /classes/{id}`, `V1 GET /teachers`, `V1 POST /classes/{id}/assignments`, `V1 GET /enrollments`, `V1 POST /enrollments/{id}/place` | Class, TeacherAssignment, ClassMembership, Student, Enrollment |
| `/hub/schedule` | M/L, schedule.read; tạo theo schedule.manage | Xem lịch lớp và tạo buổi | `V1 GET /sessions`, `V1 POST /sessions`, `V1 GET /classes` | ClassSchedule, ClassSession, Class, TeacherAssignment |
| `/hub/schedule/[id]` | M/L, schedule.read; ghi theo schedule.manage, attendance.write, lesson_note.write | Kiểm tra buổi và xử lý thay đổi | `V1 GET /sessions/{id}`, `V1 POST /sessions/{id}/reschedule`, `V1 GET /sessions/{id}/history`, `V1 POST /sessions/{id}/makeup`, `V1 PUT /sessions/{id}/attendance`, `V1 PUT /sessions/{id}/lesson-log`, `V1 GET /teachers` | ClassSession, Attendance, LessonNote, SessionChange, LessonRevision |

### Tài chính và báo cáo

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/hub/tuition-plans` | M/F, tuition_plan.manage | Tra và quản lý giá theo hiệu lực | `V2 GET /tuition-plans`, `V2 POST /tuition-plans`, `V2 PATCH /tuition-plans/{id}`, `V2 GET /finance/programs` | TuitionPlan, Program |
| `/hub/invoices` | M/F, invoice.read; tạo theo invoice.manage | Tra hóa đơn và lập nháp | `V2 GET /invoices`, `V2 POST /invoices`, `V2 GET /finance/enrollments` | Invoice, Enrollment, TuitionPlan, InvoiceItem |
| `/hub/invoices/[id]` | M/F, invoice.read; phát hành theo invoice.manage | Xác minh chứng từ và công nợ | `V2 GET /invoices/{id}`, `V2 PUT /invoices/{id}/discount` (Manager), `V2 POST /invoices/{id}/issue` | Invoice, InvoiceItem, Payment, PaymentAllocation |
| `/hub/payments` | M/F, payment.read; ghi theo payment.record | Xem và ghi khoản thu thủ công | `V2 GET /payments`, `V2 POST /payments`, `V2 GET /finance/guardians` | Payment, Invoice |
| `/hub/payments/[id]` | M/F, payment.read, ghi theo payment.confirm và payment.allocate | Xác nhận và phân bổ theo từng bước | `V2 GET /payments/{id}`, `V2 POST /payments/{id}/confirm`, `V2 POST /payments/{id}/allocations`, `V2 GET /finance/invoices` | Payment, PaymentAllocation, Invoice |
| `/hub/reports` | M/L/O/F, report.read theo lĩnh vực | Đối chiếu tổng hợp với hàng nguồn | `V2 GET /reports` | Lead, Enrollment, ClassSession, Attendance, Invoice, Payment, PaymentAllocation |

### Teacher

| Route | Người dùng, quyền | Mục đích | API | Entity / dữ liệu |
|---|---|---|---|---|
| `/teacher` | T, dashboard.read | Xem việc dạy được giao | `V2 GET /dashboard` | Teacher, ClassSession, TrialBooking, Attendance |
| `/teacher/profile` và `/teacher/profile/[id]` | T, teacher.read và teacher.availability.read trong scope cá nhân | Xem hồ sơ và lịch rảnh của mình | `V1 GET /teachers`, `V1 GET /teachers/{id}`, `V1 GET /teachers/{id}/availability` | Teacher, TeacherAvailability |
| `/teacher/classes` | T, class.read trong scope | Tìm lớp đang được phân công | `V1 GET /classes` | TeacherAssignment, Class |
| `/teacher/classes/[id]` | T, class.read trong scope | Đọc roster tối giản và buổi được cấp | `V1 GET /classes/{id}`, `V1 GET /sessions` | Class, Student, ClassMembership, TeacherAssignment, ClassSession |
| `/teacher/schedule` | T, schedule.read trong scope | Xem lịch cá nhân và tìm buổi cần thao tác | `V1 GET /sessions` | ClassSession, TeacherAssignment, Teacher |
| `/teacher/schedule/[id]` | T, schedule.read; ghi theo attendance.write và lesson_note.write | Điểm danh và ghi chú trong ca được giao | `V1 GET /sessions/{id}`, `V1 PUT /sessions/{id}/attendance`, `V1 PUT /sessions/{id}/lesson-log` | ClassSession, Attendance, LessonNote, Student |
| `/teacher/trials` | T, trial.read trong scope | Biết các buổi thử đã được giao | `V1 GET /trials` | TrialBooking, Teacher |
| `/teacher/trials/[id]` | T, trial.read trong scope | Chuẩn bị buổi thử qua thông tin tối thiểu | `V1 GET /trials/{id}` | TrialBooking, Teacher |

## Điều kiện liên kết và khoảng trống hợp đồng

- **Danh bạ và phân công.** Student/Guardian detail chỉ hiển thị liên kết khi projection trả đủ theo A2. A2 quy định thao tác liên kết/kết thúc, chưa có endpoint danh sách quan hệ riêng. Class detail dùng roster từ ClassDto. Lịch sử gán giáo viên chỉ hiện khi có projection được duyệt. Sau lệnh phân công, giữ xác nhận từ API và làm mới dữ liệu được cấp.
- **Nguồn giáo viên công khai.** Dùng hồ sơ biên tập đã duyệt. `V1 GET /teachers` là API có quyền teacher.read nên chỉ dùng nội bộ.
- **Finance.** F dùng projection V2 riêng cho Enrollment, Program, Guardian và Invoice theo quyền thao tác. Bảng phí theo Program. Dùng nhánh V2 cho ghi nhận, xác nhận và phân bổ. Quy tắc override theo Class và tương thích V1 còn mở.
- **Báo cáo.** Chỉ điều hướng drill-down tới một section được cấp và giữ kỳ/bộ lọc hỗ trợ. Tránh hiện CTA hoặc dàn dựng cột dựa trên dữ liệu A2 chưa công bố. Chốt KPI và row DTO tại M7. [API](04_API_SPECIFICATION.md) · [RBAC](07_AUTH_RBAC_SECURITY.md)

## P1/P2 dự kiến

Các đường dẫn sau là ứng viên. Pilot P0 ẩn điều hướng và áp phase gate ở route, API và worker.

| Giai đoạn | Route dự kiến | Phạm vi |
|---|---|---|
| P1 | `/parent`, `/parent/students/[id]`, `/parent/students/[id]/reports/[reportId]` | Cổng phụ huynh theo liên kết Guardian đã xác minh. Quyết định đường dẫn cuối cùng sau đối chiếu bản cũ. |
| P1 | `/portal`, `/portal/schedule`, `/portal/progress`, `/portal/reports`, `/portal/tuition`, `/portal/challenges` | Gia đình xem hồ sơ đã xác minh và nội dung đã công bố. |
| P1 | `/hub/assessments`, `/hub/coaching`, `/hub/growth-passport`, `/hub/parent-reports`, `/hub/challenges`; route teacher tương ứng chờ duyệt | Assessment, coaching, bằng chứng tiến bộ, báo cáo, hoạt động. |
| P2 | `/hub/expenses`, `/hub/payroll`, `/hub/approvals`, `/hub/finance-periods`, `/hub/notifications`, `/hub/notification-jobs`, `/hub/integrations` | Tài chính mở rộng, phân tích nâng cao, luồng phê duyệt, thông báo và tích hợp. |

## Hành trình P0 xuyên suốt

```mermaid
flowchart LR
    Intake["Khách đăng ký học thử"] --> Lead["Lead và mã tiếp nhận"]
    Lead --> Trial["Tuyển sinh đặt và ghi kết quả thử"]
    Trial --> Ready{"Đủ điều kiện chuyển đổi?"}
    Ready -->|Chưa| Trial
    Ready -->|Có| Domains{"Domain B4/B5 đã sẵn sàng?"}
    Domains -->|Chưa| Pending["Hiển thị chờ chuyển đổi, giữ Lead"]
    Domains -->|Có| Place{"Lớp phù hợp còn chỗ?"}
    Place -->|Chưa| Wait["Rollback chuyển đổi, giữ trạng thái Lead"]
    %% Khi lớp đầy, chọn lại lớp trước khi ghi danh
    Wait --> Place
    Place -->|Có| Convert["Liên kết People, tạo Enrollment và placement"]
    Convert --> Class["ClassMembership và lịch lớp"]
    Class --> Session["Buổi giao cho giáo viên"]
    Session --> Attendance["Điểm danh và ghi chú"]
    Convert --> Invoice["Phát hành Invoice cho Enrollment"]
    Invoice --> Payment["Ghi nhận khoản thu và xử lý theo phiên bản"]
    Attendance --> Dashboard["Dashboard và Reports theo vai trò"]
    Payment --> Dashboard
```

Enrollment là đầu vào cho tài chính. Luồng hóa đơn có thể diễn ra song song với học vụ. Sau mỗi lệnh commit, truy vấn lại những danh sách và tổng hợp liên quan trong cùng scope.

### Đăng ký → trial → conversion → placement

```mermaid
sequenceDiagram
    actor G as Khách
    actor M as Manager
    actor O as Admissions
    participant API as NestJS V1
    participant DB as MySQL
    G->>API: POST /public/trial-requests với consent và key
    API->>DB: Ghi Lead và kết quả idempotency
    API-->>G: 201 và reference
    M->>API: PATCH /leads/{id} để phân công Lead mới
    O->>API: POST /trials với lead, teacher, thời gian và key
    alt Trùng lịch
        API-->>O: 409 và giữ lựa chọn trên UI
    else Đặt thành công
        O->>API: PATCH /trials/{id} với version và kết quả
        alt B3 chờ domain B4/B5
            Note over O,API: Hiển thị lý do chờ, giữ nguyên Lead và dữ liệu ghi danh
        else B4/B5 đã tích hợp
            O->>API: POST /leads/{id}/convert với class_id và key
            API->>DB: Ghi People, Enrollment và placement trong transaction
            API-->>O: Enrollment và placement hoặc 409 khi lớp đầy
            Note over O,API: Đổi lớp sau đó là thao tác placement riêng

        end
    end
```

Sau trial intake, phản hồi công khai chỉ chứa mã tiếp nhận. Retry dùng cùng payload và key. Chuyển đổi B5 bị rollback nếu lớp đầy. Sau khi Enrollment đã tồn tại, thao tác chuyển lớp là luồng riêng. Kiểm quyền theo hồ sơ trên mọi bước.

### Class → session → attendance

```mermaid
sequenceDiagram
    actor L as Academic Lead
    actor T as Teacher
    participant API as NestJS V1
    participant DB as MySQL
    L->>API: POST /classes và POST /classes/{id}/assignments
    L->>API: POST /sessions với thời gian, weeks và key
    API->>DB: Kiểm tra assignment và xung đột cả trial lẫn session
    API-->>L: Session đã tạo hoặc lỗi xung đột
    T->>API: GET /sessions/{id} theo phân công
    API-->>T: Roster tối giản và version
    T->>API: PUT /sessions/{id}/attendance với toàn bộ tập và version
    alt Version cũ hoặc roster đổi
        API-->>T: Lỗi theo A2, yêu cầu tải bản hiện tại
    else Đúng quyền và version
        API->>DB: Ghi Attendance, audit và tăng version
        API-->>T: Session đã cập nhật
        T->>API: PUT /sessions/{id}/lesson-log với version mới
    end
```

L hoặc M có thể đổi riêng một buổi, hủy, chọn người thay hoặc đặt học bù theo trạng thái. Giáo viên chỉ ghi buổi thuộc scope và cửa sổ chỉnh sửa. Khi ghi hai loại dữ liệu, dùng version vừa trả cho bước sau. Khi lỗi mạng, đọc lại trước khi gửi lại. Giữ draft trong tab khi còn quyền. [Transaction](03_DATABASE_DESIGN.md) · [Teacher scope](07_AUTH_RBAC_SECURITY.md)

### Invoice → payment → dashboard

```mermaid
sequenceDiagram
    actor F as Finance
    participant API as NestJS API
    participant DB as MySQL
    F->>API: POST /invoices và POST /invoices/{id}/issue
    API->>DB: Gắn Enrollment và kỳ, chốt dòng phí V2
    F->>API: POST /payments với Decimal và key
    F->>API: POST /payments/{id}/confirm với key
    F->>API: POST /payments/{id}/allocations với key và các dòng
    API->>DB: Khóa Payment và Invoice, kiểm currency và hai số dư
    API-->>F: Lô đã ghi hoặc lỗi phân bổ
    F->>API: GET /dashboard hoặc GET /reports cùng phiên bản
    API->>DB: Đọc tổng hợp và hàng nguồn trong scope
    API-->>F: Kỳ, subtotal từng tiền tệ và kết quả trong scope
```

V2 tách ghi nhận, xác nhận, phân bổ và tiền chưa phân bổ. Cutoff và drill-down theo quy tắc đã duyệt. Dialog ghi rõ số tiền và loại thao tác để người dùng đọc lại. Lỗi thay đổi số dư giữ draft, tải số dư mới và kiểm lại trước khi gửi. [Truy vết](11_REQUIREMENTS_TRACEABILITY.md) · [Kế hoạch kiểm thử](08_TEST_PLAN.md) · [UI/UX](05_UI_UX_DESIGN.md)
