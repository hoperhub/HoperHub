# 03 · Thiết kế cơ sở dữ liệu

**A2 · PROPOSED.** ERD và từ điển dưới mô tả thiết kế mục tiêu. Schema đang chạy local do migration 001–007 xác định. PRD gốc và phê duyệt nghiệp vụ vẫn thiếu. [Kế hoạch](01_PROJECT_PLAN.md) · [Kiến trúc](02_SYSTEM_ARCHITECTURE.md) · [ADR](12_ARCHITECTURE_DECISIONS.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)

## 1. Hiện trạng và quy ước

Hiện thực local dùng `mysql2` và các migration trong `backend/mysql/`. Một số tên vật lý khác thiết kế ở ERD:

| Tên thiết kế | Bảng hoặc cách lưu trong mã hiện tại |
|---|---|
| Session, AuditLog, RolePermission, UserRole | `login_sessions`, `identity_audit`, `users.role_id` và grant từ [security.cjs](../backend/src/security.cjs). Invite/PasswordReset còn thuộc thiết kế. [Identity](../backend/mysql/001-foundation.sql) · [Audit](../backend/mysql/002-identity-audit.sql) |
| LeadActivity, LeadStatusHistory, IdempotencyRecord | `lead_events` gộp hoạt động và trạng thái. Intake giữ khóa và fingerprint trên `leads`; học vụ và tài chính dùng request ledger riêng. [Intake](../backend/mysql/003-public-intake.sql) · [CRM](../backend/mysql/004-crm-admissions.sql) |
| StudentGuardian, liên kết hồ sơ Lead | `student_guardians`, `student_guardian_events`, `lead_people`. [People](../backend/mysql/005-people.sql) |
| ClassMembership, ClassSchedule, SessionChange, LessonRevision | `memberships`, `class_schedules` và lịch sử trong `academic_events`. [Học vụ](../backend/mysql/006-academic.sql) |
| Invoice, Payment và PaymentAllocation | MySQL lưu Decimal. Payment liên kết Invoice qua `payment_allocations`. [Tài chính](../backend/mysql/007-finance.sql) |

- Tên bảng và cột SQL dùng `snake_case`. Entity dùng `PascalCase`. Giữ tên bảng vật lý nếu truy vấn hiện hữu còn dùng.
- `ID` là `VARCHAR(120)` tương thích key hiện có. `V(n)` là `VARCHAR(n)`, `UTC` là `DATETIME(3)` chuẩn hóa UTC, `D` là `DATE`, `Money` là `DECIMAL(18,2)`. `?` cho phép `NULL`. Các trường khác bắt buộc.
- Mỗi entity có PK `id ID` trừ các khóa khác ghi rõ. `→` chỉ FK. Dùng InnoDB, `utf8mb4`, FK và `ON DELETE RESTRICT` cho dữ liệu nghiệp vụ. Dọn dữ liệu kỹ thuật theo chính sách đã kiểm tra.
- Ngày nghiệp vụ, kỳ học phí và ngày hiệu lực dùng `Asia/Ho_Chi_Minh`. Lịch theo giờ địa phương có timezone IANA. Thời điểm thực tế lưu UTC. Trường mới qua API ở ISO 8601 có offset hoặc `Z`. Giữ định dạng giờ Việt Nam của `starts` và `ends` trong v1. Khoảng hiệu lực `[from, to)` cho phép hai khoảng liền kề. `ClassSchedule.through_on` là ngày sinh buổi cuối cùng được phép, tính cả ngày đó.
- VND dùng số nguyên đồng, USD tối đa hai chữ số thập phân. Kiểm tra số chữ số và scale trước khi bind, dùng phép tính Decimal chính xác. API trả số tiền ở dạng chuỗi Decimal. Tính báo cáo và đối soát theo từng currency. Kiểu cột và quy tắc tài chính mới áp dụng với hợp đồng `/api/v2`. [API](04_API_SPECIFICATION.md)

### Danh mục bảng vật lý của migration 001–007

| Migration | Bảng do migration tạo |
|---|---|
| 001–002 | `roles`, `users`, `login_sessions`, `identity_audit` |
| 003–004 | `programs`, `leads`, `lead_events`, `trials` |
| 005 | `levels`, `students`, `guardians`, `student_guardians`, `student_guardian_events`, `teachers`, `teacher_availability`, `lead_people` |
| 006 | `academic_lock`, `classes`, `enrollments`, `memberships`, `teacher_assignments`, `class_schedules`, `class_sessions`, `attendance`, `lesson_notes`, `academic_events`, `academic_requests` |
| 007 | `finance_lock`, `tuition_plans`, `invoices`, `invoice_items`, `payments`, `payment_allocations`, `finance_events`, `finance_requests` |

Runner tạo thêm `schema_migrations` để lưu filename và SHA-256. UUID nghiệp vụ trong migration thường dùng `CHAR(36)`. Audit/event có ID số ở các bảng quy định như vậy. Trial trỏ `trials.teacher_id` tới `users.id`, còn Session trỏ `class_sessions.teacher_id` tới `teachers.id`. Khi đối chiếu lịch, nối hai đường qua `teachers.user_id`. ID `VARCHAR(120)` dưới đây là ký hiệu của thiết kế mục tiêu. [Migration runner](../backend/scripts/migrate.mjs) · [Trial SQL](../backend/mysql/004-crm-admissions.sql) · [Academic SQL](../backend/mysql/006-academic.sql)

## 2. ERD mục tiêu P0

```mermaid
erDiagram
  USER ||--o| USER_ROLE : holds
  USER o|--o{ USER_ROLE : grants
  ROLE ||--o{ USER_ROLE : assigns
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : authorizes
  USER ||--o{ SESSION : opens
  USER ||--o{ INVITE : receives
  USER ||--o{ PASSWORD_RESET : requests
  USER o|--o{ AUDIT_LOG : acts
  USER o|--o| TEACHER : represents
  USER o|--o{ LEAD : owns
  USER o|--o{ LEAD_ACTIVITY : records
  USER o|--o{ LEAD_STATUS_HISTORY : changes
  USER ||--o{ ATTENDANCE : records
  USER ||--o{ LESSON_NOTE : authors
  USER ||--o{ SESSION_CHANGE : changes
  USER ||--o{ LESSON_REVISION : revises
  USER ||--o{ PAYMENT : records
  USER o|--o{ PAYMENT : confirms
  USER ||--o{ PAYMENT_ALLOCATION : allocates
  PROGRAM ||--o{ LEAD : interests
  LEAD ||--o{ LEAD_ACTIVITY : records
  LEAD ||--o{ LEAD_STATUS_HISTORY : transitions
  LEAD ||--o{ TRIAL_BOOKING : books
  TEACHER ||--o{ TRIAL_BOOKING : teaches
  LEAD o|--o| ENROLLMENT : converts
  STUDENT ||--o{ STUDENT_GUARDIAN : links
  GUARDIAN ||--o{ STUDENT_GUARDIAN : links
  STUDENT ||--o{ ENROLLMENT : enrolls
  PROGRAM ||--o{ LEVEL : defines
  PROGRAM ||--o{ CLASS : offers
  PROGRAM ||--o{ ENROLLMENT : admits
  LEVEL o|--o{ CLASS : groups
  ENROLLMENT ||--o{ CLASS_MEMBERSHIP : places
  CLASS ||--o{ CLASS_MEMBERSHIP : includes
  TEACHER ||--o{ TEACHER_ASSIGNMENT : teaches
  TEACHER ||--o{ TEACHER_AVAILABILITY : declares
  CLASS ||--o{ TEACHER_ASSIGNMENT : assigns
  CLASS ||--o{ CLASS_SCHEDULE : repeats
  CLASS ||--o{ CLASS_SESSION : holds
  CLASS_SCHEDULE o|--o{ CLASS_SESSION : generates
  TEACHER ||--o{ CLASS_SESSION : delivers
  CLASS_SESSION o|--o| CLASS_SESSION : makes_up
  CLASS_SESSION ||--o{ ATTENDANCE : records
  STUDENT ||--o{ ATTENDANCE : attends
  CLASS_SESSION ||--o| LESSON_NOTE : documents
  CLASS_SESSION ||--o{ SESSION_CHANGE : revises
  CLASS_SESSION ||--o{ LESSON_REVISION : tracks
  PROGRAM ||--o{ TUITION_PLAN : prices
  CLASS o|--o{ TUITION_PLAN : overrides
  ENROLLMENT ||--o{ INVOICE : bills
  INVOICE ||--o{ INVOICE_ITEM : contains
  TUITION_PLAN o|--o{ INVOICE_ITEM : prices
  GUARDIAN o|--o{ PAYMENT : pays
  INVOICE ||--o{ PAYMENT_ALLOCATION : receives
  PAYMENT ||--o{ PAYMENT_ALLOCATION : funds
  IDEMPOTENCY_RECORD {
    string scope PK
    string request_key PK
    string request_hash
    string result_ref
  }
```

Một Invoice đã phát hành có ít nhất một InvoiceItem. ERD bao quát các bảng mục tiêu và FK. `AuditLog.target_type/target_id` và `IdempotencyRecord.result_ref` là tham chiếu đa hình, không có FK. Transaction xác thực đích và ghi bằng chứng ngay khi tạo. Từ điển dưới đây xác định chi tiết khóa ghép, index và điều kiện trạng thái.

## 3. Danh tính và audit

| Entity và hiện trạng | Cột mục tiêu | Khóa, chỉ mục và quy tắc |
|---|---|---|
| User · `users` | `email V(254)`, `display_name V(160)`, `password_hash V(255)?`, `state V(24)`, `created_at UTC` | Unique email chuẩn hóa. `invited`, `active`, `locked`. Khóa tài khoản làm phiên hết quyền ở request tiếp theo. |
| Role, Permission · đề xuất | Mỗi bảng có `key V(64)`, `label V(120)`, `active BOOL` | Unique `key` từng bảng. Seed khóa quyền ổn định. Giữ cột role cũ khi chuyển đổi. |
| UserRole, RolePermission · đề xuất | PK `(user_id, role_id)` và `(role_id, permission_id)`, tất cả là FK. UserRole có `granted_by? → User`, `granted_at UTC`. | Index đảo theo role và permission. Giữ một vai trò hiệu lực mỗi User trong P0 đến khi quyền kết hợp được duyệt, với unique `user_id` và lịch sử trong AuditLog. |
| Session · `login_sessions` | `token_hash CHAR(64)` PK, `user_id → User`, `created_at UTC`, `expires_at UTC`, `revoked_at UTC?`, `csrf_nonce BINARY(32)` | Index `(user_id, expires_at)` và `expires_at`. Trạng thái suy ra từ hết hạn và thu hồi. Giới hạn tuyệt đối 8 giờ là đề xuất ban đầu. CSRF sử dụng nonce riêng theo phiên. |
| Invite, PasswordReset · lời mời hiện có, reset đề xuất | `token_hash CHAR(64)` PK, `user_id → User`, `created_at UTC`, `expires_at UTC`, `used_at UTC?`, `revoked_at UTC?` | Index user và expiry. Tiêu thụ một lần trong transaction. Vô hiệu hóa link cũ khi cấp link thay thế. |
| AuditLog · `audit` | `id BIGINT` tự tăng, `actor_id? → User`, `action V(64)`, `target_type V(48)`, `target_id ID`, `at UTC`, `request_id V(64)`, `reason V(240)?`, `summary JSON?` | Chỉ thêm. Index `(target_type, target_id, at)` `(actor_id, at)` và `request_id`. Giới hạn dữ liệu nhận dạng trong `summary`. |
| IdempotencyRecord · `requests` | PK `(scope V(160), request_key V(120))`, `request_hash CHAR(64)`, `result_ref V(120)`, `response_status SMALLINT UNSIGNED`, `result_snapshot JSON?`, `created_at UTC`, `expires_at UTC?` | Bản ghi kết quả cùng transaction nghiệp vụ. Index `expires_at`. Chỉ lưu snapshot response theo allowlist khi không thể tái tạo từ tham chiếu bất biến. Giới hạn quyền đọc, dung lượng và retention. |

## 4. Tuyển sinh và hồ sơ

| Entity và hiện trạng | Cột mục tiêu | Khóa, chỉ mục và quy tắc |
|---|---|---|
| Lead · `leads` | `reference V(48)`, `contact_name V(120)`, `channel V(254)`, `learner_name V(120)`, `availability V(240)?`, `program_id → Program`, `owner_id? → User`, `source V(100)`, `locale CHAR(2)?`, `status V(24)`, `fingerprint CHAR(64)?`, `consent_version V(32)?`, `consented_at UTC?`, `created_at UTC` | Unique `reference` do server tạo. Index `(owner_id, status, created_at)` và `(fingerprint, created_at)`. Quy trình `new → consulting → trial_scheduled → trial_done → enrolled`, với nhánh `closed` theo quy tắc. Trial vắng hoặc bị hủy có thể quay về `consulting` theo chính sách đã duyệt và ghi lịch sử. Đồng ý cũ thiếu bằng chứng giữ giá trị chưa biết. |
| LeadActivity, LeadStatusHistory · `activities` và bổ sung lịch sử | Cả hai có `lead_id → Lead`, `actor_id? → User`, `at UTC`. Activity có `kind V(48)`, `note TEXT?`. History có `from_status V(24)?`, `to_status V(24)`, `reason V(240)?`. | Index `(lead_id, at, id)`. Chỉ thêm. Có thể dùng activity làm lịch sử nếu bảo toàn trạng thái trước và sau. |
| TrialBooking · `trials` | `lead_id → Lead`, `teacher_id → Teacher`, `starts_at UTC`, `ends_at UTC`, `status V(24)`, `outcome TEXT?`, `version INT UNSIGNED`, `scheduled_lead_id ID?` sinh từ `lead_id` khi status là `scheduled` | Index `(teacher_id, starts_at)` và `(lead_id, status)`. Một lịch `scheduled` mỗi Lead, dùng unique `scheduled_lead_id` (NULL cho trạng thái còn lại). CHECK `starts_at < ends_at`. Kết quả `completed`, `absent` hoặc `cancelled`. |
| Student · `students` | `name V(160)`, `birth_date D?`, `state V(24)` | Index tên hoặc bộ lọc đã duyệt. `active`, `archived`. Giữ lịch sử Enrollment và Attendance khi lưu trữ hồ sơ. |
| Guardian · `guardians` | `name V(160)`, `email V(254)?`, `phone V(32)?`, `state V(24)` | Index tra cứu contact chuẩn hóa. Gia đình có thể chia sẻ contact. Giữ contact cũ trong quá trình backfill nếu chưa phân loại được. |
| StudentGuardian · `student_guardians` | PK `(student_id, guardian_id)`, hai FK tương ứng. `relationship V(48)?`, `linked_at UTC`, `verified_at UTC?`, `ended_at UTC?` | Index `(guardian_id, student_id)`. Quan hệ nhiều-nhiều. Lưu lịch sử thay đổi qua audit. Trong P1, quyền xem dựa trên liên kết đã xác nhận và còn hiệu lực. |
| Teacher · `teachers` | `user_id? → User`, `display_name V(160)`, `state V(24)` | Unique `user_id` khi có. Tài khoản active và liên kết Teacher hiệu lực mới có quyền giáo viên. Duy trì ràng buộc hiện tại đến khi có nhu cầu hồ sơ chưa có tài khoản. |
| TeacherAvailability · đề xuất | `teacher_id → Teacher`, `weekday TINYINT`, `start_minute SMALLINT`, `end_minute SMALLINT`, `timezone V(64)`, `valid_from D`, `valid_to D?` | Index `(teacher_id, valid_from, weekday)`. Khoảng phút trong ngày hợp lệ và theo thứ tự. Kiểm tra booking độc lập với availability. |

## 5. Học vụ, lớp và điểm danh

| Entity và hiện trạng | Cột mục tiêu | Khóa, chỉ mục và quy tắc |
|---|---|---|
| Program, Level · đề xuất chuẩn hóa | Program có `code V(48)`, `slug V(100)`, `label V(160)`, `state V(24)`, `published_at UTC?`. Level có `program_id → Program`, `code V(48)`, `label V(160)`, `position INT`, `state V(24)`. | Unique code/slug ở Program và `(program_id, code)` và `(program_id, id)` ở Level để hỗ trợ FK ghép. Dùng `active` hoặc `retired` để giữ tham chiếu lịch sử. |
| Class · `classes` | `program_id → Program`, `level_id? → Level`, `name V(160)`, `capacity INT`, `state V(24)` | Index `(program_id, state)`. Sức chứa dương. Nếu có Level, Level thuộc Program, dùng FK ghép `(program_id, level_id)` → `Level(program_id, id)`. Archive chặn placement mới, giữ lịch sử. |
| Enrollment · `enrollments` | `student_id → Student`, `program_id → Program`, `lead_id? → Lead`, `start_on D`, `end_on D?`, `state V(24)` | Unique `lead_id` nếu có. Index `(student_id, start_on)`. Một lần chuyển Lead thành Enrollment. `active`, `completed`, `withdrawn`. CHECK `end_on > start_on` khi có ngày kết thúc. Duy trì Enrollment khi đổi lớp. |
| ClassMembership · `memberships` | `enrollment_id → Enrollment`, `class_id → Class`, `from_on D`, `to_on D?` | Unique `(enrollment_id, from_on)`, index `(class_id, from_on, to_on)`. Chặn khoảng giao nhau và vượt sức chứa. Kết thúc placement cũ và thêm placement mới trong cùng transaction. |
| TeacherAssignment · `assignments` | `class_id → Class`, `teacher_id → Teacher`, `from_on D`, `to_on D?` | Unique `(class_id, from_on)`, index `(teacher_id, from_on)`. Một giáo viên chính ở một ngày hiệu lực. Chặn gán chồng thời gian. |
| ClassSchedule · `recurring_schedules` | `class_id → Class`, `weekday TINYINT`, `start_minute SMALLINT`, `duration_minutes SMALLINT`, `timezone V(64)`, `from_on D`, `through_on D`, `state V(24)` | Index `(class_id, from_on, through_on)`. Kiểm tra khoảng và giới hạn số buổi tạo theo hợp đồng. |
| ClassSession · `class_sessions` | `class_id → Class`, `schedule_id? → ClassSchedule`, `teacher_id → Teacher`, `makeup_for_id? → ClassSession`, `original_start_at UTC`, `starts_at UTC`, `ends_at UTC`, `state V(24)`, `version INT UNSIGNED` | Unique `(schedule_id, original_start_at)` cho buổi sinh tự động và `makeup_for_id` có giá trị. Index `(teacher_id, starts_at)` và `(class_id, starts_at)`. Kiểm tra schedule thuộc class và lịch bù thuộc lớp của buổi gốc. Lưu giáo viên hiệu lực hoặc giáo viên thay. `scheduled`, `completed`, `cancelled`. |
| Attendance · `attendance` | PK `(session_id, student_id)`, hai FK. `status V(24)`, `recorded_by → User`, `recorded_at UTC` | Index `(student_id, session_id)`. Roster theo ngày buổi học. `present`, `late`, `excused`, `absent`. Bản ghi thiếu là chưa điểm danh. |
| LessonNote · tách logic từ `class_sessions.lesson_log` | `session_id → ClassSession`, `author_id → User`, `body TEXT`, `updated_at UTC` | Unique `session_id`. Cập nhật theo version của session và lưu revision. |
| SessionChange, LessonRevision · `session_changes`, `lesson_revisions` | Mỗi bảng có `session_id → ClassSession`, `actor_id → User`, `at UTC`, `kind V(48)`. Lưu `previous JSON`, `reason V(240)?`, thêm `next JSON` khi cần. | Index `(session_id, at, id)`. Append-only. Đối chiếu giá trị ngày giờ cũ và mới khi đổi lịch. |

## 6. Tài chính

| Entity và hiện trạng | Cột mục tiêu | Khóa, chỉ mục và quy tắc |
|---|---|---|
| TuitionPlan · đề xuất | `program_id → Program`, `class_id? → Class`, `amount Money`, `currency CHAR(3)`, `valid_from D`, `valid_to D?`, `state V(24)` | Index chương trình, lớp, currency và ngày hiệu lực. Chặn plan chồng nhau ở cùng phạm vi. Xác nhận chính sách override và giảm trừ trước khi dùng. |
| Invoice · `invoices` | `enrollment_id → Enrollment`, `number V(48)?`, `period CHAR(7)`, `due_on D`, `issued_at UTC?`, `currency CHAR(3)`, `state V(24)` | Unique `(enrollment_id, period)` và số hóa đơn khi cấp. Index `(currency, state, due_on)` và `(issued_at, currency)`. `draft`, `issued`, `voided`. Tình trạng `unpaid`, `partial` hoặc `paid` suy ra từ phân bổ đã xác nhận. |
| InvoiceItem · đề xuất | `invoice_id → Invoice`, `tuition_plan_id? → TuitionPlan`, `description V(240)`, `amount Money` | Index `invoice_id`. Khóa giá trị dòng khi phát hành. Dòng chuyển đổi có thể để trống plan nếu nguồn thiếu bằng chứng. |
| Payment · `payments` | `payer_guardian_id? → Guardian`, `amount Money`, `currency CHAR(3)`, `method V(24)`, `reference V(120)?`, `received_on D`, `recorded_by → User`, `created_at UTC`, `confirmed_at UTC?`, `confirmed_by? → User`, `state V(24)` | Index `(currency, state, received_on)` và `(currency, confirmed_at)`. `cash` hoặc `transfer`. Chuyển khoản bắt buộc có reference. Unique `(method, reference)` khi có theo đề xuất một kênh chuyển khoản P0. Cần duyệt phạm vi unique trước khi nhập nhiều nguồn. `recorded`, `confirmed`, `voided`. Kỳ thu phản ánh `received_on` và trạng thái xác nhận tại cutoff đã duyệt. |
| PaymentAllocation · đề xuất | `payment_id → Payment`, `invoice_id → Invoice`, `allocation_batch_id ID`, `amount Money`, `created_at UTC`, `created_by → User` | Unique `(payment_id, allocation_batch_id, invoice_id)` và index `(invoice_id, created_at)` cùng `(payment_id, created_at)`. IdempotencyRecord lưu ID lô do máy chủ tạo. Replay cùng phạm vi, key và payload trả lô cũ. Các lô khác có thể tiếp tục phân bổ vào cùng hóa đơn nếu còn dư. Chặn số tiền không dương và phân bổ vượt giới hạn. Phân bổ cùng currency và giữ audit. |

Mã tài chính V2 hiện chuyển đổi Decimal chính xác và trả chuỗi. Baseline V1 chưa có để xác minh định dạng legacy. [Hàm tiền tệ](../backend/src/finance-money.ts)

Một Invoice theo Enrollment/kỳ dùng một currency. Công nợ là tổng InvoiceItem trừ phân bổ từ Payment đã xác nhận. Tiền chưa áp dụng là số đã xác nhận trừ tổng đã phân bổ. Payment đã xác nhận nhưng chưa phân bổ được tính vào thực thu và tiền chưa áp dụng. Số dư Invoice thay đổi khi phân bổ. Báo cáo theo kỳ có cutoff rõ và subtotal VND, USD riêng. P0 giữ nguyên tiền theo currency gốc. [API](04_API_SPECIFICATION.md) · [Kế hoạch kiểm thử](08_TEST_PLAN.md)

## 7. Transaction, audit và lịch sử

| Thao tác | Biên transaction và điều kiện |
|---|---|
| Trial intake | Xác nhận khóa gửi lại và fingerprint, tạo Lead, ghi audit và kết quả idempotency trong một giao dịch. Contact chung có thể thuộc nhiều học viên. |
| Chuyển Lead sau B4/B5 | Với `class_id`, B5 tạo hoặc dùng lại liên kết People, tạo Enrollment và placement, đổi Lead sang `ENROLLED` và ghi lịch sử trong cùng transaction. Lớp đầy làm rollback. Nếu không truyền `class_id`, thực hiện bước liên kết hồ sơ B4 và giữ nguyên trạng thái Lead. [Handler](../backend/src/admissions.ts) · [API](04_API_SPECIFICATION.md) |
| Xếp và chuyển lớp | Khóa Enrollment rồi các Class liên quan theo ID tăng dần. Kiểm tra Program, hiệu lực, chồng Membership và sức chứa tại mọi mốc thay đổi trong khoảng hiệu lực được ghi. Thay đổi capacity dùng cùng khóa Class, kiểm tra placement hiệu lực hoặc tương lai. Từ chối sửa hồi tố làm đổi roster của buổi đã lưu chuyên cần. Chốt Membership cũ và thêm Membership mới trong cùng giao dịch. |
| Đặt trial, tạo lịch, đổi/hủy/dạy thay và học bù | Xác định tập khóa từ snapshot. Khóa Lead nếu là trial hoặc Class nếu là buổi học, rồi khóa hàng Teacher cũ và mới theo ID tăng dần, sau đó mới khóa TrialBooking hoặc ClassSession cần cập nhật. Mọi writer của hai loại buổi dùng cùng khóa Teacher. Nếu tập khóa đã đổi, rollback và xác định lại từ snapshot mới. Đọc trạng thái mới nhất bằng locking read. Kiểm tra giao nhau trên TrialBooking và ClassSession với điều kiện `existing.starts_at < requested.ends_at` và `existing.ends_at > requested.starts_at`, loại buổi đang sửa, bỏ buổi hủy và kiểm tra cả các ứng viên trong batch. Với ClassSession còn kiểm tra chồng giờ cùng Class. Kiểm lại assignment, phiên bản, quyền và ghi cả batch, lịch sử và audit hoặc rollback. |
| Tạo hoặc thay lịch rảnh, phân công và bảng phí | Khóa Teacher hoặc Class chủ quản trước khi kiểm tra các khoảng hiệu lực. Với TuitionPlan, khóa Program rồi Class (nếu có), kiểm tra chồng phạm vi/currency, cho phép phạm vi Class ghi đè Program nếu được duyệt. Kiểm lại integrity giữa các FK và giữ hiệu lực lịch sử. |
| Điểm danh và ghi chú | Khóa Class rồi ClassSession để đồng bộ với việc đổi roster. Kiểm tra version, trạng thái, quyền và roster hiệu lực. Lưu batch hoặc note, tăng version, ghi revision và audit. PK ghép giữ một hàng mỗi session/student. |
| Phát hành, xác nhận và phân bổ | Kiểm tra plan có hiệu lực và unique kỳ trước khi phát hành. PaymentAllocation dùng một transaction cho batch, audit và idempotency. Mọi writer tác động phân bổ khóa Payment trước, rồi các Invoice theo ID tăng dần, đọc lại tổng hiện hành sau khi khóa. Invoice-only mutation khóa Invoice và không lấy khóa Payment sau đó. Kiểm tra Payment confirmed, Invoice issued, cùng currency và giới hạn hai phía. Mỗi batch commit đầy đủ hoặc rollback. Giữ khóa rộng đã xác minh nếu cần để tương thích. |
| Tài khoản và khôi phục | Tiêu thụ token một lần, cập nhật mật khẩu, thu hồi session và ghi audit cùng transaction. [Auth và Security](07_AUTH_RBAC_SECURITY.md) |

Tạo chỉ mục bằng migration nhỏ và xác minh truy vấn bằng `EXPLAIN` trên dữ liệu staging đại diện. Dùng khóa DB cho invariant có thể bao phủ bằng unique/check. Dùng transaction cho ràng buộc chéo nhiều hàng. Audit ghi actor, thời điểm, kết quả và request ID. Lưu trữ hồ sơ nghiệp vụ và áp dụng ẩn danh theo chính sách Hoper đã duyệt. Các điều chỉnh tài chính cần thẩm quyền duyệt và phải có lịch sử. [Tiêu chuẩn](09_DEVELOPMENT_STANDARDS.md)

Với finance, dùng CHECK số tiền dương và currency thuộc tập được duyệt. Invoice issued có số và thời điểm phát hành. Payment confirmed có thời điểm và actor xác nhận. PaymentAllocation giữ nguyên dòng sau commit. Khi báo cáo tại cutoff, lọc `confirmed_at` và `PaymentAllocation.created_at` theo mốc tương ứng, giữ riêng tổng phần chưa phân bổ. Finance cần duyệt quy tắc xác nhận muộn.

### Vòng đời và thời hạn lưu

| Bảng | Vòng đời, lưu và dọn |
|---|---|
| User, Role, Permission, UserRole, RolePermission | Khóa tài khoản hoặc vô hiệu role và permission. Giữ FK lịch sử và AuditLog khi sửa grant. Quyền từng tài khoản có một role hiệu lực. Ẩn danh trường hồ sơ theo chính sách đã duyệt. |
| Session, Invite, PasswordReset | Hết hạn, thu hồi hoặc tiêu thụ theo loại. Sau khoảng giữ phục vụ điều tra đã duyệt, dọn token/hash hết hiệu lực theo index expiry. Link mời đề xuất 48 giờ, reset 30 phút. |
| AuditLog, IdempotencyRecord | Audit append-only và phân quyền đọc. Retention audit theo loại sự kiện. Idempotency có TTL theo action, dùng lại kết quả trong cửa sổ đã công bố. Giữ key ghi thu và phân bổ theo chính sách Finance, bảo toàn unique nghiệp vụ độc lập với TTL. |
| Lead, LeadActivity, LeadStatusHistory, TrialBooking | Lead chuyển đổi hoặc đóng. Trial kết thúc ở completed, absent hoặc cancelled. Activity và lịch sử chỉ thêm. Ẩn danh PII Lead đã đóng theo thời hạn duyệt, giữ tham chiếu nghiệp vụ cần thiết và bằng chứng consent theo chính sách. |
| Student, Guardian, StudentGuardian, Teacher, TeacherAvailability | Archive hồ sơ. End liên kết theo yêu cầu và giữ audit, bổ sung hoặc kết thúc khoảng lịch rảnh có hiệu lực. Dọn thông tin liên hệ sau khi áp dụng hold và kiểm tra lịch sử/hóa đơn liên quan. |
| Program, Level, Class, Enrollment, ClassMembership, TeacherAssignment | Retire danh mục, archive Class, đóng Enrollment hoặc khoảng hiệu lực. Giữ lớp, ghi danh, placement và phân công lịch sử phục vụ chuyên cần và đối soát. |
| ClassSchedule, ClassSession, Attendance, LessonNote, SessionChange, LessonRevision | Schedule kết thúc hoặc archive, session hoàn tất hoặc hủy. Attendance và note cập nhật theo version và quyền, thay đổi lưu revision. Giới hạn đọc revision theo quyền hiện tại và thời hạn lưu hồ sơ học vụ đã duyệt. |
| TuitionPlan, Invoice, InvoiceItem, Payment, PaymentAllocation | Đóng plan và đóng băng dòng hóa đơn đã phát hành. Khoản thu đã xác nhận và lô phân bổ giữ lịch sử. P0 chưa cung cấp endpoint đảo bút toán. Giữ chứng từ và audit theo lịch nghiệp vụ đã duyệt. |

Chủ dữ liệu chốt TTL, mốc bắt đầu, người được truy cập và quy trình tạm giữ dữ liệu cho từng nhóm trước pilot dữ liệu thật. Áp dụng cùng chính sách với bản xuất và vòng đời backup. Transaction retry có giới hạn khi deadlock, dùng cùng idempotency key và tránh phát lại tác vụ bên ngoài trước commit.

## 8. Migration và seed an toàn

1. Xác định commit và schema chính thức, chụp backup, khôi phục trên schema cách ly và so sánh ledger. Mở rộng schema bằng cột/bảng tương thích trước. Bảo toàn ID, các lần thử, thành viên lớp, lịch hủy và trạng thái thu.
2. Backfill theo batch có thể chạy lại. Chuyển ID chương trình qua mapping đã duyệt và giữ giá trị cũ làm nguồn đối chiếu. Tạo InvoiceItem VND tương đương số tiền cũ và ứng viên allocation 1:1 từ Payment cũ. Đối chiếu receipt chưa đối soát theo chính sách M6 trước khi coi là confirmed. Đánh dấu trường hợp chưa rõ để Finance kiểm tra.
3. So sánh count, FK, tổng theo kỳ/currency, danh sách chưa xác nhận và số dư từng Invoice. Duy trì hợp đồng tài chính v1 trong thời gian chuyển đổi. Kích hoạt v2 theo kế hoạch cutover đã duyệt với một đường ghi có thẩm quyền. Ghi cách rollback khi đổi trạng thái hoặc có giao dịch mới.
4. Tách quyền DDL sang bước phát hành một lần. Duy trì ledger và checksum. Thử khôi phục trước khi chuyển production. Có thể đánh giá Prisma sau P0 trên schema cách ly. [Triển khai](10_DEPLOYMENT_PLAN.md)
5. Seed chỉ dùng dữ liệu tổng hợp với mã ổn định, gồm vai trò, chương trình/lớp, hồ sơ liên kết Guardian, chuỗi trial và buổi học, Invoice VND/USD và khoản chờ xác nhận. Cho phép seed chạy lại hoặc làm sạch schema thử riêng theo quy trình. Fixture chỉ chứa danh tính, khoản thu và thông tin đăng nhập giả lập.
