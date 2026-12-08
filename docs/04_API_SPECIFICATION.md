# 04. Đặc tả API

**Thiết kế A2 và đối chiếu B8 · 03/12/2026.** Hợp đồng đã chạy local được mô tả ở các đoạn “Hiện thực” hoặc “Thực thi”. Các bảng đề xuất vẫn cần PRD và phê duyệt khi thay đổi hành vi. [Kế hoạch](01_PROJECT_PLAN.md) · [Kiến trúc](02_SYSTEM_ARCHITECTURE.md) · [Bằng chứng B8](13_IMPLEMENTATION_PROGRESS.md#rà-soát-chất-lượng-b8)

**Đối chiếu runtime B8:** Các mục ghi “Hiện thực” và [ca liên thông](08_TEST_PLAN.md#kết-quả-thực-thi-b8) mô tả mã local hiện có. Path thực tế xem tại `/api/docs-json` trên cổng Nest dev. Danh mục A2 không chứng minh mọi route đã được triển khai: chưa có invite/reset, Finance/Reports hiện dùng V2, và không có baseline Finance/Reports V1 để kiểm tương thích.

## Quy ước và phiên bản

- Trình duyệt gọi API REST qua cùng origin với Next.js. Proxy chuyển tiếp đến NestJS. Session dùng cookie `hoper_session`. Các request xác thực và phản hồi riêng tư dùng `Cache-Control: no-store`.
- Giữ `/api/v1`, tên resource số nhiều và tên trường hiện hữu như `student_id`, `class_id`. Dùng `GET` để đọc, `PATCH` để cập nhật từng phần, `PUT` để thay một tập dữ liệu và `POST` để tạo hoặc chuyển trạng thái. Giữ các thao tác nghiệp vụ như `/convert`, `/place`, `/reschedule` và `/issue`.
- Thêm route tương thích ngược vào v1. Đề xuất v2 cho Finance, Dashboard và Reports vì kiểu tiền, vòng đời khoản thu và ý nghĩa tổng hợp thay đổi. Duy trì v1 cho client còn phụ thuộc. Lập danh sách consumer, đối soát dữ liệu và chuyển theo từng màn hình. Chỉ bật nghiệp vụ USD và phân bổ nhiều hóa đơn sau khi client và báo cáo liên quan chuyển sang v2.
- Dữ liệu thời điểm lưu theo UTC. Giữ định dạng giờ Việt Nam `YYYY-MM-DDTHH:mm` mà v1 đang nhận/trả ở các trường `starts`, `ends`. Trường thời điểm mới dùng ISO 8601 có offset hoặc `Z`. Ngày nghiệp vụ như `received_on` dùng `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh`. `period` dùng `YYYY-MM`. ID là chuỗi bất biến.
- DTO v1 giữ hình dạng phản hồi hiện có. Danh sách thường dùng `{items,total,page,limit}` với `page` từ 1, `limit` mặc định 25 và tối đa 100. Danh sách lồng như lịch sử có thể giữ `{items}`. V2 dùng cùng cấu trúc danh sách khi phân trang. Tài nguyên trả trực tiếp dưới dạng object. Dùng `201` cho tạo mới, `200` cho đọc/cập nhật có body, `202` cho yêu cầu gửi email reset và `204` khi thao tác mới xác định rõ không có body.
- `q` tối đa 100 ký tự. Chỉ hỗ trợ bộ lọc và sắp xếp theo danh sách cho phép của từng route. Dùng thứ tự ổn định với ID làm tiêu chí phụ. Lấy `total` sau khi áp dụng quyền và bộ lọc. Kiểm tra enum, độ dài, loại dữ liệu, khoảng ngày và giới hạn request ở biên DTO. Trả `400` cho trường sai thay vì tự nới phạm vi.

## Lỗi, đối chiếu và xử lý gửi lại

Báo cáo A0 ghi `ApiErrors` trả `{code,message}`. Đề xuất bổ sung `requestId` và `fields` theo cách tương thích. Proxy tạo hoặc chấp nhận mã định danh có định dạng và độ dài hợp lệ từ biên tin cậy, chuyển tới NestJS, trả `X-Request-ID`, và dùng cùng giá trị trong log. UI ánh xạ mã lỗi ổn định sang thông báo theo ngôn ngữ. Giữ SQL, dữ liệu cá nhân và stack trace trong kênh chẩn đoán nội bộ phù hợp.

```json
{
  "code": "INVALID_INPUT",
  "message": "Kiểm tra lại thông tin đã nhập.",
  "requestId": "01JEXAMPLEHOPERREQUEST",
  "fields": [{ "field": "channel", "code": "INVALID_FORMAT" }]
}
```

| HTTP | Ý nghĩa và xử lý phía UI |
|---|---|
| `400` | DTO sai, trường ngoài giới hạn hoặc token reset không hợp lệ. Đưa focus vào trường lỗi đầu tiên nếu có. |
| `401` | Chưa đăng nhập, phiên hết hạn hoặc sai thông tin đăng nhập. Hiện trạng đăng nhập trả thông báo chung. |
| `403` / `404` | Thiếu quyền thao tác hoặc không tìm thấy tài nguyên trong phạm vi được phép. Khi mã định danh thuộc hồ sơ nhạy cảm, dùng chính sách `404` nhất quán để hạn chế tiết lộ. Kiểm tra hợp đồng v1 trước khi thay mã lỗi mà client đang dùng. |
| `409` | Chuyển trạng thái sai, xung đột lịch, phiên bản cũ, vượt số dư hoặc dùng lại key với payload khác. UI tải lại dữ liệu khi nhận `STALE_VERSION`. |
| `429` | Vượt giới hạn yêu cầu. Trả `Retry-After` khi biết thời gian chờ. |
| `500` / `502` / `503` | Lỗi ứng dụng, lỗi kết nối proxy hoặc dịch vụ chưa sẵn sàng. Hiện mã yêu cầu và cách thử lại phù hợp. |

Khảo sát trước ghi nhận `Idempotency-Key` ở nhận đăng ký, tạo lịch và ghi thu v1. V2 local yêu cầu key khi tạo/phát hành Invoice và khi ghi nhận/xác nhận/phân bổ Payment. Lưu phạm vi hành động, actor hoặc phạm vi public, fingerprint của DTO chuẩn hóa và tham chiếu kết quả trong cùng transaction với nghiệp vụ. Cùng key và nội dung trả status và kết quả đã commit sau khi kiểm tra lại quyền hiện tại. Cùng key và nội dung khác trả `409 IDEMPOTENCY_CONFLICT`. Phạm vi gồm version, action, resource và actor hoặc phạm vi public. Các handler local dùng key 16–120 ký tự thuộc `[A-Za-z0-9_-]`. Phạm vi và chuẩn hóa fingerprint theo từng handler. Khóa unique xử lý cả retry đồng thời. Snapshot giới hạn trường dữ liệu và retention. Nếu mất phản hồi sau commit, client giữ key cũ khi thử lại. Dùng các khóa tự nhiên độc lập như một Enrollment cho Lead, duy nhất `(enrollment_id, period)` cho Invoice và `(session_id, student_id)` cho Attendance. Gửi lại lô PaymentAllocation bằng chính key cũ trả đúng lô đã tạo. Thời hạn giữ key do chính sách lưu trữ xác định.

## Danh mục v1

Đường dẫn tương đối với `/api/v1`. Dấu † biểu thị route đề xuất mới. Route còn lại dựa trên danh mục khảo sát. Body, status và quyền dưới đây là hợp đồng mục tiêu A2. Tại M0, đối chiếu OpenAPI, handler, consumer và hành vi trước khi bổ sung trường bắt buộc hoặc đổi response v1. [RBAC](07_AUTH_RBAC_SECURITY.md) · [Báo cáo nguồn](13_IMPLEMENTATION_PROGRESS.md)

### Validation dùng chung

`{id}` là chuỗi không rỗng, tối đa 120 ký tự. Trường có `?` là tùy chọn. PATCH cần ít nhất một trường cho phép. DTO từ chối thuộc tính lạ, null ngoài trường cho phép và ngày không có thực. Length theo từ điển dữ liệu. `from/to` là ngày nghiệp vụ, khoảng báo cáo tối đa 366 ngày, gồm cả hai ngày. `version` là số nguyên không âm. Các route liệt kê trả `Page<T> = {items:T[],total,page,limit}`, mặc định sort giảm dần theo thời điểm tạo hoặc thời điểm nghiệp vụ rồi ID, với danh mục theo thứ tự cấu hình/tên rồi ID. Query chỉ nhận trường đã liệt kê. Danh sách lịch tăng dần theo `starts,id`.

Header `Idempotency-Key` bắt buộc tại các route đánh dấu “+ key”. Với route v1 cũ, chỉ bắt buộc sau khi nâng consumer và kiểm tra hợp đồng. Browser write dùng Origin và CSRF theo loại endpoint. [CSRF](07_AUTH_RBAC_SECURITY.md)

### 1. Website và đăng ký học thử

| Method và URL | Permission | Request hoặc query → success | Validation và lỗi đặc thù |
|---|---|---|---|
| `GET /public/config` | Public | `locale?` → `200 PublicCatalogDto` | Chỉ trả Program active đã công bố. Locale mặc định là `vi`, nhận `vi/en`. |
| `POST /public/trial-requests` | Public | `{contact,channel,learner?,program,availability?,locale,consent_accepted,consent_version}` + key → `201 {reference}` | `channel` là email hoặc số điện thoại, `program` là UUID của Program đã công bố, consent phải true và đúng version. Server ghi `consented_at`. Áp dụng `400`, `409 IDEMPOTENCY_CONFLICT` và `429`. Nếu client cũ còn hoạt động, đổi form và DTO cùng đợt theo hợp đồng đã xác minh. |

**Hiện thực B2 local:** `program` nhận UUID đã công bố; `learner` và `availability` tùy chọn, form không thu hai trường này. Không chấp nhận trường `source` từ client; server lưu `WEBSITE`/`NEW`. Key có 16–120 ký tự chữ, số, dấu gạch ngang hoặc gạch dưới; client dùng UUID ngẫu nhiên. Lead lưu hash của key và fingerprint bất biến cùng một thao tác ghi. Catalog/consent chỉ mở khi bật demo local; mặc định không nhận dữ liệu.

Ngoài demo, `GET /public/config` trả danh sách rỗng, `accepting_trials: false` và `consent_version: null`; POST hợp lệ về Origin và JSON trả `503`. Chế độ demo không được bật với `NODE_ENV=production`.

### 2. Xác thực và phân quyền

| Method và URL | Permission | Request hoặc query → success | Validation và lỗi đặc thù |
|---|---|---|---|
| `POST /auth/login` | Public | `{email,password}` → `200 ActorDto` + cookie | Email chuẩn hóa, tài khoản active, lỗi chung `401 INVALID_CREDENTIALS`, rate limit `429`. |
| `GET /auth/me` | Session | Cookie → `200 ActorDto` | Kiểm tra session và role có hiệu lực. |
| `GET /auth/csrf` † | Session | Cookie → `200 {csrf_token}` | `no-store`. Token ràng buộc session. Không gia hạn session. |
| `POST /auth/logout` | Session | Body rỗng → `200 {ok:true}` + xóa cookie | Thu hồi phiên hiện tại. |
| `POST /auth/accept-invite` · đề xuất | Token mời | `{token,password}` → `200 {ok:true}` | Token đúng loại, chưa dùng, chưa thu hồi, còn hạn. Tài khoản invited. Lỗi token chung `400 INVALID_TOKEN`. |
| `POST /auth/password-reset/request` † | Public | `{email}` → `202`, body rỗng | Cùng phản hồi với email hợp lệ đã hoặc chưa đăng ký. Giới hạn gửi. |
| `POST /auth/password-reset/complete` † | Token reset | `{token,password}` → `204` | Tiêu thụ một lần, đổi hash và thu hồi phiên trong cùng transaction. `400 INVALID_TOKEN`. |
| `GET /users` | `identity.admin` | `q,state,role,page,limit` → `200 Page<ActorDto>` | Lọc role và state theo enum được duyệt. |
| `POST /users` · đề xuất | `identity.admin` | `{email,name,role}` → `201 ActorDto` | Unique email chuẩn hóa. Tạo trạng thái invited và gửi link qua kênh duyệt. Kiểm tra consumer trước khi đổi cơ chế giao link v1. |
| `PATCH /users/{id}` | `identity.admin` | `{role?,state?}` → `200 ActorDto` | Qua allowlist và chuyển trạng thái hợp lệ. Chặn tự nâng quyền hoặc vô hiệu Admin active cuối. Thu hồi phiên nếu quyền đổi. `409 LAST_ADMIN`. |
| `GET /audit` | `audit.read` | `actor_id,action,target_type,target_id,from,to,page,limit` → `200 Page<AuditDto>` | Scope theo loại audit được duyệt. Lược reason hoặc summary nhạy cảm. |

### 3. CRM và tuyển sinh

| Method và URL | Permission | Request hoặc query → success | Validation và lỗi đặc thù |
|---|---|---|---|
| `GET /admissions/options` | `lead.manage` | → options theo vai trò | Chương trình active và tài khoản Teacher active có hồ sơ Teacher active. Danh sách người nhận phân công chỉ trả cho Manager. |
| `GET /leads` | `lead.read` | `q,status,owner_id,program_id,source,from,to,page,limit` → `200 Page<LeadSummaryDto>` | Lọc scope trước khi tìm và đếm. |
| `GET /leads/{id}` | `lead.read` | ID → `200 LeadDetailDto` | Trả activity và chuyển trạng thái đã giới hạn theo quyền. |
| `PATCH /leads/{id}` | `lead.manage` | `{assigned?,note?,close?}` → `200 {id,status}` | `assigned` là User ID có quyền/active, `note` tối đa 2.000 ký tự, `close` là lý do 1–240 ký tự. Chặn sửa Lead enrolled/closed. `409 INVALID_STATE`. |
| `GET /trials` | `trial.read` | `lead_id,teacher_id,status,from,to,page,limit` → `200 Page<TrialDto>` | Teacher chỉ nhận projection đã gán cho mình. Bộ lọc không nới scope. |
| `GET /trials/{id}` | `trial.read` | ID → `200 TrialDto` | Kiểm tra scope trên bản ghi. |
| `POST /trials` | `trial.manage` | `{lead_id,teacher_id,starts,ends}` + key → `201 {id}` | Lead hợp lệ, Teacher active, thời lượng dương, giới hạn lịch scheduled và kiểm tra giao nhau. `409 SCHEDULE_CONFLICT` hoặc `INVALID_STATE`. |
| `PATCH /trials/{id}` | `trial.manage` | `{version,action,teacher_id?,starts?,ends?,outcome?}` → `200 TrialDto` | `action` là reschedule, complete, mark_absent hoặc cancel. Reschedule cần cặp giờ hợp lệ. Complete cần outcome tối đa 2.000 ký tự. Chỉ cập nhật từ scheduled và theo version. |
| `POST /leads/{id}/convert` | `admission.convert` | Không có `class_id` → 200 với liên kết People ở trạng thái `PENDING_ENROLLMENT`. Có `class_id` và idempotency key → 201 với Enrollment và placement. | Kiểm outcome, scope và sức chứa. Nhánh B5 ghi People/Enrollment/placement và trạng thái `ENROLLED` trong cùng transaction. Xem ghi chú B4/B5 bên dưới. |

#### Hợp đồng bổ sung B3 và điều kiện chuyển đổi

**Hiện thực B3.** `POST /leads` nhận `contact,channel,learner?,program_id,source?`; nguồn nội bộ là `MANUAL`, `REFERRAL`, `PHONE` hoặc `OTHER`. `PATCH /leads/{id}` thêm trường liên hệ, `learner`, `program_id`, `next_follow_up_at` và `status`. `assigned` chỉ dành cho Manager, nhận ID tài khoản tuyển sinh active hoặc null. `GET /admissions/options` cung cấp chương trình, tài khoản giáo viên active và (chỉ cho Manager) người được phân công. Lead detail trả 20 sự kiện gần nhất trong `history`. Lọc thời gian dùng mốc từ bao gồm và mốc đến loại trừ; `limit` từ 1 đến 100.

B3 dùng ID tài khoản Teacher active để đặt lịch, không tạo hồ sơ giáo viên thứ hai. `POST /trials` dùng key riêng theo actor; `PATCH /trials/{id}` nhận thêm `feedback`, và từ chối version cũ với `409 VERSION_CONFLICT`. Chỉ ghi tham dự/vắng từ giờ bắt đầu. Teacher không nhận `lead_id`, outcome hoặc feedback. `POST /leads/{id}/convert` trả `409 CONVERSION_PENDING_DEPENDENCIES` cho hồ sơ đã học thử và đúng quyền/phạm vi; không thay đổi dữ liệu. `201 EnrollmentDto` chỉ là hợp đồng đích B5.

Các mục sau là đề xuất để đối chiếu với PRD, schema và client chính thức. Bảng route phía trên giữ hợp đồng tham chiếu đang được rà soát.

| Nghiệp vụ | Hướng bổ sung |
|---|---|
| Tạo và sửa Lead nội bộ | Xác minh `POST /leads` hoặc route tạo sẵn có. Với `lead.manage`, kiểm trường liên hệ, học viên, chương trình và nguồn nội bộ được phép. Server gán trạng thái khởi tạo. Mở rộng `PATCH /leads/{id}` theo allowlist cho sửa hồ sơ và lịch follow-up. Kiểm scope của Lead trước ghi. |
| Phân công và tư vấn | Manager phân công cho tài khoản active đủ điều kiện. Admissions xử lý hồ sơ được giao theo scope. Dùng activity cho tư vấn và ghi lại lịch sử khi người phụ trách hoặc trạng thái thay đổi. Trả DTO theo quyền đọc trường. |
| Lịch thử và kết quả | Kiểm xung đột giữa hai lịch thử ngay ở B3. Kiểm chung lịch thử và ClassSession ở B5. Đối chiếu cách lưu tham dự, kết quả và phản hồi với `outcome` hiện có trước khi thêm trường. |
| Chờ chuyển đổi ở B3 | UI hiển thị lý do chờ với người có quyền. Giữ route chuyển đổi ngoài phần phát hành nếu chưa có handler thật. Nếu đã có handler nhưng thiếu domain phụ thuộc, xử lý theo hợp đồng lỗi đã xác minh và từ chối trước khi ghi. Giữ Lead và dữ liệu ghi danh hiện tại. |
| Chuyển đổi hoàn chỉnh | Sau B4/B5, endpoint chỉ trả `201 EnrollmentDto` khi commit tạo hoặc liên kết Student/Guardian, tạo đúng một Enrollment, đổi Lead sang `ENROLLED` và ghi lịch sử. Replay hợp lệ trả lại kết quả đã commit. |

**Ma trận chuyển trạng thái đề xuất.** Đây là tên nghiệp vụ B3. Chuẩn hóa cách lưu và đọc trạng thái lịch sử sau khi kiểm schema và consumer. `closed` hay `trial_done` cũ chỉ ánh xạ khi biết rõ lý do hoặc kết quả tương ứng.

| Trạng thái hiện tại | Trạng thái đích đề xuất | Điều kiện |
|---|---|---|
| `NEW` | `CONTACTED`, `LOST` | Ghi được hoạt động liên hệ hoặc lý do đóng. |
| `CONTACTED` | `TRIAL_SCHEDULED`, `LOST` | Lịch hợp lệ đã được lưu hoặc có lý do đóng. |
| `TRIAL_SCHEDULED` | `TRIAL_ATTENDED`, `NO_SHOW`, `CONTACTED` | Ghi kết quả tham dự/vắng. Trả về `CONTACTED` khi hủy theo quy tắc duyệt. Đổi giờ giữ nguyên trạng thái và vẫn lưu lịch sử. |
| `NO_SHOW` | `CONTACTED`, `TRIAL_SCHEDULED`, `LOST` | Ghi liên hệ lại, lịch mới hợp lệ hoặc lý do đóng. |
| `TRIAL_ATTENDED` | `LOST`, `ENROLLED` | Đóng có lý do. `ENROLLED` chỉ do chuyển đổi thật sau B4/B5. |
| `ENROLLED`, `LOST` | Kết thúc trong đề xuất B3 | Việc mở lại hồ sơ cần quy tắc được duyệt. |

Backend kiểm quyền, trạng thái hiện tại và điều kiện đích. Từ chối chuyển không hợp lệ trước mọi thay đổi. Với thao tác tạo hoặc cập nhật lịch, lưu TrialBooking, trạng thái Lead liên quan và lịch sử trong cùng transaction. [Mốc nghiệm thu](01_PROJECT_PLAN.md) · [Kiểm thử](08_TEST_PLAN.md)

### 4. Học viên và phụ huynh

**Hiện thực B4.** `POST /students`, `POST /guardians` và `POST /teachers` tạo hồ sơ. Student nhận `level_id` tùy chọn từ `GET /levels`; xóa lựa chọn bằng null. Không có xóa cứng. `POST /students/{id}/guardians` nhận `relationship` và `is_primary?`. `PATCH /students/{id}/guardians/{guardian_id}` nhận `is_primary?` và `verified?`. Mỗi Student có tối đa một liên hệ chính còn hiệu lực. Kết thúc và liên kết lại giữ bản ghi cũ; quan hệ mới không kế thừa xác minh. Đọc chi tiết chỉ trả quan hệ có cả hai đầu trong phạm vi.

Teacher nhận `skills` và `user_id` ở POST/PATCH; trạng thái hồ sơ không thay đổi trạng thái tài khoản. `GET /people/teacher-accounts` trả tài khoản Teacher active chưa liên kết cho người quản lý hồ sơ. Admissions không nhận tài khoản, kỹ năng hoặc lịch rảnh. Teacher chỉ đọc hồ sơ active của chính mình. `PUT /teachers/{id}/availability` dùng ngày kết thúc không bao gồm, giữ các khoảng trước ngày hiệu lực và không sửa lịch thử đã đặt. B3 dùng ID tài khoản trong TrialBooking; M5 dùng ID hồ sơ Teacher ổn định cho phân công mới.

`POST /leads/{id}/convert` ở B4 nhận `student_id?`, `student_name?`, `guardian_id?`, `guardian_name?`, `relationship?`. Chọn ID để liên kết rõ ràng hoặc tạo mới; không tự ghép dựa trên số điện thoại/email. Trả `200 {student_id, guardian_id, link_id, state: 'PENDING_ENROLLMENT'}` cho Lead đã học thử; cùng Lead/payload trả kết quả cũ sau kiểm scope, payload khác trả `409 PEOPLE_ALREADY_LINKED`. Không ghi đè hồ sơ/quan hệ đã có. Trạng thái Lead không đổi; B5 mới hoàn tất ghi danh và có thể trả `201 EnrollmentDto`.

| Method và URL | Permission | Request hoặc query → success | Validation và lỗi đặc thù |
|---|---|---|---|
| `GET /students` | `student.read` | `q,state,page,limit` → `200 Page<StudentDto>` | Projection theo học thuật/tuyển sinh, scope áp dụng trước khi đếm. |
| `GET /students/{id}` | `student.read` | ID → `200 StudentDto` | Birth date hoặc liên kết chỉ hiện khi policy cho phép. |
| `PATCH /students/{id}` † | `student.manage` | `{name?,birth_date?,state?}` → `200 StudentDto` | Birth date không trong tương lai, state active/archived. Kiểm tra tác động trước archive. |
| `GET /guardians` | `guardian.read` | `q,state,page,limit` → `200 Page<GuardianDto>` | Tìm contact chỉ khi role có quyền đọc trường contact. |
| `GET /guardians/{id}` | `guardian.read` | ID → `200 GuardianDto` | Lọc cả Guardian và Student liên kết theo scope. |
| `PATCH /guardians/{id}` † | `guardian.manage` | `{name?,email?,phone?,state?}` → `200 GuardianDto` | Chuẩn hóa liên hệ, hỗ trợ null để bỏ contact theo chính sách, kiểm tra active links trước archive. |
| `POST /students/{id}/guardians` | `people.relationship.manage` | `{guardian_id,relationship,is_primary?}` → `201 StudentGuardianDto` | Kiểm hai hồ sơ active trong scope. Một người liên hệ chính còn hiệu lực trên mỗi Student. Nếu nối lại, tạo quan hệ mới và giữ bản ghi lịch sử. |
| `POST /students/{id}/guardians/{guardian_id}/end` † | `people.relationship.manage` | `{reason}` → `201 StudentGuardianDto` (B4) | Lý do 1–240 ký tự. Đặt `ended_at` phía server. Lặp với quan hệ đã kết thúc trả trạng thái hiện có. |

### 5. Giáo viên

| Method và URL | Permission | Request hoặc query → success | Validation và lỗi đặc thù |
|---|---|---|---|
| `GET /teachers` | `teacher.read` | `q,state,page,limit` → `200 Page<TeacherDto>` | O chỉ đọc thông tin đặt lịch, T chỉ đọc hồ sơ mình. |
| `POST /teachers` † | `teacher.manage` | `{name,user_id?}` → `201 TeacherDto` | User ID tùy chọn. Nếu có, phải active, mang role Teacher và chưa được liên kết. Kiểm tra scope trước khi gắn. |
| `GET /teachers/{id}` | `teacher.read` | ID → `200 TeacherDto` | Account ID và lịch rảnh theo projection. |
| `PATCH /teachers/{id}` | `teacher.manage` | `{name?,state?}` → `200 TeacherDto` | Tên 1–160 ký tự ánh xạ `display_name`. Archive chặn phân công mới. Giải quyết buổi tương lai trước khi archive. Quyền tài khoản đi qua Identity. |
| `GET /teachers/{id}/availability` | `teacher.availability.read` | `on?` → `200 {items:TeacherAvailabilityDto[]}` | Scope theo hồ sơ như trên. |
| `PUT /teachers/{id}/availability` † | `teacher.manage` | `{timezone,effective_on,windows:[{weekday,start_minute,end_minute,valid_from,valid_to?}]}` → `200 {items:TeacherAvailabilityDto[]}` | IANA timezone được hỗ trợ, weekday ISO 1–7, `0 ≤ start_minute < end_minute ≤ 1440`. Tối đa 50 cửa sổ. Thay lịch từ ngày hiệu lực và giữ lịch sử trước đó. Giữ buổi đã đặt, trả lỗi nếu cửa sổ mới tự chồng. |

### 6. Catalog, lớp, lịch và điểm danh

| Method và URL | Permission | Request hoặc query → success | Validation và lỗi đặc thù |
|---|---|---|---|
| `GET /programs` † | `catalog.read` | `q,state,page,limit` → `200 Page<ProgramDto>` | Lọc state được hỗ trợ. |
| `POST /programs` † | `catalog.manage` | `{code,slug,label}` → `201 ProgramDto` | Chuẩn hóa code/slug, unique, mặc định active và chưa công bố. |
| `PATCH /programs/{id}` † | `catalog.manage` | `{label?,state?,published?}` → `200 ProgramDto` | Chỉ công bố Program active. Server đặt hoặc xóa `published_at`. |
| `GET /catalog/levels` | `catalog.read` | → `200 {items}` | Danh mục Level cho quản lý catalog. Picker Student dùng `GET /levels` với `student.read`. |
| `POST /levels` † | `catalog.manage` | `{program_id,code,label,position}` → `201 LevelDto` | Program active, unique code trong Program, position nguyên không âm. |
| `PATCH /levels/{id}` † | `catalog.manage` | `{label?,position?,state?}` → `200 LevelDto` | Giữ liên kết Program. Retired chặn áp dụng mới. |
**Thực thi B5:** `POST /classes` thêm `kind` (`GROUP`, `ONE_TO_ONE`). `POST /enrollments` tạo ghi danh và placement cùng giao dịch; `POST /enrollments/{id}/end` kết thúc theo ngày không bao gồm. `POST /class-schedules` nhận `{class_id,starts_on,weeks?,rules?}` và key; quy tắc chứa `weekday,time,duration_minutes?`, mặc định thứ 2/4/6 lúc 18:00 (VN), 60 phút. `POST /sessions/{id}/reschedule` thêm action `complete`. Attendance dùng enum `PRESENT/ABSENT/LATE/EXCUSED`. `POST /leads/{id}/convert` có `class_id`, `starts?` và key sẽ trả 201 kèm Enrollment và placement; nếu thiếu `class_id`, giữ hành vi stage B4 với 200.

| `GET /classes` | `class.read` | `q,program_id,state,page,limit` → `200 Page<ClassDto>` | Teacher chỉ đọc lớp được giao theo policy. |
| `GET /classes/{id}` | `class.read` | ID → `200 ClassDto` | Roster trả projection và áp scope. Giáo viên dạy thay dùng endpoint buổi được giao. |
| `POST /classes` | `class.manage` | `{name,program,level_id?,capacity}` → `201 {id}` | `program` ánh xạ `program_id`; Level cùng Program và active. Capacity nguyên dương. |
| `PATCH /classes/{id}` | `class.manage` | `{name?,capacity?,state?}` → `200 ClassDto` | Giảm capacity chỉ khi mọi placement hiệu lực/tương lai còn hợp lệ. `409 CAPACITY_CONFLICT`. |
| `POST /classes/{id}/assignments` | `class.manage` | `{teacher_id,starts}` + key → `201 {id}` | `starts` là ngày hiệu lực ánh xạ `from_on`. Đóng kỳ phân công mở trước khi thêm. Các buổi đã tạo giữ teacher snapshot; sửa buổi theo endpoint lịch. |
| `GET /enrollments` | `enrollment.read` | `student_id,program_id,class_id,state,page,limit` → `200 Page<EnrollmentDto>` | F chỉ đọc projection lập hóa đơn. |
| `POST /enrollments/{id}/place` | `enrollment.place` | `{class_id,starts?}` + key → `200 ClassMembershipDto` | `starts` ánh xạ `from_on`, mặc định ngày nghiệp vụ. Giữ lịch sử và kiểm tra sức chứa, Program, khoảng hiệu lực. |
| `GET /sessions` | `schedule.read` | `from,days,class_id,teacher_id,incomplete,page,limit` → `200 Page<ClassSessionDto>` | `days` 1–31, bộ lọc áp scope theo từng buổi. |
| `GET /sessions/{id}` | `schedule.read` | ID → `200 ClassSessionDto` | Roster theo ngày buổi, teacher chỉ buổi được giao. |
| `POST /sessions` | `schedule.manage` | `{class_id,starts,ends,weeks?}` + key → `201 {id,sessions}` | `weeks` 1–12, thời lượng dương. Suy weekday, start_minute, duration_minutes và through_on từ giờ v1. Kiểm tra toàn bộ batch và lịch thử. |
| `POST /sessions/{id}/reschedule` | `schedule.manage` | `{version,action,reason,starts?,ends?,teacher_id?}` + key → `200 ClassSessionDto` | Action reschedule/cancel/substitute. Chỉ buổi scheduled chưa ghi chuyên cần/note. Reschedule cần cặp giờ, substitute cần teacher_id, reason bắt buộc. `409 STALE_VERSION` hoặc `SCHEDULE_CONFLICT`. |
| `GET /sessions/{id}/history` | `schedule.manage` | `page,limit` → `200 Page<SessionChangeDto>` | Lịch sử trong scope học thuật. |
| `POST /sessions/{id}/makeup` | `schedule.manage` | `{starts,ends}` + key → `201 {id}` | Buổi gốc đã hủy, cùng Class, một buổi bù mỗi buổi gốc. Kiểm tra xung đột như tạo buổi. |
| `PUT /sessions/{id}/attendance` | `attendance.write` | `{version,entries:[{student_id,status}]}` → `200 ClassSessionDto` | Thay toàn bộ tập Attendance của buổi, kiểm tra roster và khóa ghép. Entry trùng hoặc ngoài roster bị từ chối. Nếu mạng lỗi, đọc lại version và kết quả trước khi gửi lại. |
| `PUT /sessions/{id}/lesson-log` | `lesson_note.write` | `{version,note}` → `200 ClassSessionDto` | Plain text tối đa 8.000 ký tự, lưu `LessonNote.body` và revision. Kiểm tra quyền, buổi hủy, cửa sổ sửa và version. |

## 7–8. Tuition, Payments, Dashboard và Reports

### Hợp đồng v1 cần bảo toàn trong thời gian chuyển đổi

Theo báo cáo A0, mức tiền v1 là số nguyên VND. Một Payment gắn một Invoice. Chỉ tiêu thực thu v1 có thể tính khoản đã ghi nhận trước khi đối soát. Giữ luồng này cho consumer v1 đến khi hoàn thành cutover.

**Bằng chứng legacy.** Các route V1 trong bảng này thuộc ghi nhận A0. Finance/Reporting ở workspace hiện tại dùng V2. Xác minh consumer và dữ liệu V1 trước khi đưa cutover vào phạm vi.

| Method và URL | Quyền và mục đích | Request → response | Validation và lỗi nghiệp vụ hiện có |
|---|---|---|---|
| `GET/POST /invoices`, `GET /invoices/{id}` · Theo A0 | `invoice.read` khi GET, `invoice.manage` khi POST | `q,page,limit` hoặc `{enrollment_id,period,due_on,amount}` → trang, hóa đơn mới hoặc chi tiết với payments. | Kỳ tháng hợp lệ, VND dương và trong giới hạn, Enrollment tồn tại. Cùng kỳ có thông tin khác trả `409`. |
| `POST /invoices/{id}/issue` · Theo A0 | `invoice.manage` | ID hóa đơn → hóa đơn với ngày phát hành. | `404` nếu thiếu hóa đơn, `409` nếu hạn đã qua và chưa phát hành. Gọi lại sau phát hành trả cùng hóa đơn. |
| `GET/POST /payments`, `POST /payments/{id}/reconcile` · Theo A0 | `payment.read` khi GET, `payment.record` khi ghi, `payment.confirm` khi đối soát | Danh sách hoặc `{invoice_id,amount,received_on,method,reference?}` với `Idempotency-Key` → `{payment,balance}`. Đối soát theo ID trả Payment với dấu thời gian đối soát. | Invoice đã phát hành, số tiền trong số dư, ngày nhận không sau hôm nay, `method` là `cash` hoặc `transfer`. Chuyển khoản yêu cầu reference. `400`, `404`, `409`. |
| `GET /dashboard`, `GET /reports` · Theo A0 | `dashboard.read` hoặc `report.read` theo route | Report dùng `from,to,class_id?,source?` → phần dữ liệu và hàng nguồn theo vai trò. Dashboard trả biến thể theo role. | Quyền kiểm tra theo phạm vi nghiệp vụ và phần tài chính. `400` khi khoảng ngày sai, `403` khi thiếu quyền. |

### Hợp đồng v2 hiện có tại local

Các route dưới đây thuộc `/api/v2` và đã có handler local. Phê duyệt ADR-09/10 và đối soát consumer V1 nếu có là điều kiện phát hành. Lọc theo query allowlist và dùng `page,limit` cho danh sách.

| Method và URL | Quyền và mục đích | Request → response | Kiểm tra và lỗi đặc thù |
|---|---|---|---|
| `GET/POST /tuition-plans` | `tuition_plan.manage` · bảng phí hiệu lực | `program_id,currency,on,page,limit` hoặc `{program_id,currency,amount,valid_from,valid_to?}` → `200 Page<TuitionPlanDto>` hoặc `201 TuitionPlanDto` khi tạo. | Currency `VND`/`USD`, số tiền dương, không chồng kỳ cùng phạm vi. `400`, `404`, `409`. |
| `GET /tuition-plans/{id}` | `tuition_plan.manage` | UUID → `200 TuitionPlanDto` kèm `history` | `404` khi thiếu bảng phí. |
| `PATCH /tuition-plans/{id}` | `tuition_plan.manage` | `{valid_to}` → `200 TuitionPlanDto` | Kết thúc hiệu lực tương lai, kiểm tra khoảng và giữ snapshot của InvoiceItem. |
| `GET/POST /invoices`, `GET /invoices/{id}` | `invoice.read` khi GET, `invoice.manage` khi POST | `period,currency,state,page,limit` hoặc `{enrollment_id,period,due_on,currency}` + key → `200 Page<InvoiceDto>` hoặc `200 InvoiceDto` khi đọc, `201 {id}` khi tạo. Chi tiết có `items`, `allocations` và `history`. | Enrollment hợp lệ, kế hoạch phí hiệu lực, một hóa đơn mỗi ghi danh/kỳ. `400`, `404`, `409`. |
| `PUT /invoices/{id}/discount` | `invoice.discount.approve` · Manager | `{amount,reason}` → `200 InvoiceDto` | Chỉ nháp, số tiền dương không vượt học phí, ghi người duyệt và lý do. |
| `POST /invoices/{id}/issue` | `invoice.manage` · phát hành | Body rỗng + key → `200 {id}`. Đọc snapshot dòng phí qua GET chi tiết. | Chỉ phát hành nháp hợp lệ. Gọi lại trả cùng hóa đơn. `404`, `409`. |
| `GET/POST /payments`, `GET /payments/{id}` | `payment.read` khi GET, `payment.record` khi POST | `currency,state,from,to,method,page,limit` hoặc `RecordPaymentDto {payer_guardian_id?,payer_name?,amount,currency,method,reference?,received_on}` + key → `200 Page<PaymentDto>`, `200 PaymentDto` cho chi tiết hoặc `201 {id,state}` khi ghi. | Tiền dương đúng độ chính xác, ngày nhận không ở tương lai, `cash/transfer`. Chuyển khoản cần reference chuẩn hóa theo chính sách unique. `400`, `404`, `409`. |
| `POST /payments/{id}/confirm` | `payment.confirm` · xác nhận thực thu | Body rỗng + key → `200 PaymentDto`. Phân bổ qua route riêng. | Chỉ xác nhận khoản ghi nhận hợp lệ. Gọi lại trả cùng kết quả. Actor xác nhận được lưu ở server. `404`, `409`. |
| `POST /payments/{id}/allocations` | `payment.allocate` · phân bổ khoản đã xác nhận | `Idempotency-Key`, `AllocatePaymentDto {items:[{invoice_id,amount}]}` → `201 {batch_id,items,invoice_balances}`. Mỗi item phản hồi có `id,payment_id,invoice_id,allocation_batch_id,amount`. Thời điểm tạo xuất hiện trên projection chi tiết. | Invoice đã phát hành, cùng currency, mỗi invoice một lần trong lô, tổng tiền không vượt số dư của Payment hoặc Invoice. `400`, `404`, `409`. |
| `GET /dashboard` | `dashboard.read` | `from?,to?,program_id?,lead_status?,trial_status?,class_state?,currency?` → `200 DashboardDto`. | Mặc định từ đầu tháng đến hôm nay nếu không truyền ngày. Khi lọc theo Program, báo cáo tổng hợp không trả phần Finance. Nếu chỉ có quyền Finance, trả `400`. |
| `GET /reports` | `report.read` | Cùng query với Dashboard, thêm `section` bắt buộc → `200 ReportDto`. | Chỉ chọn một section được cấp quyền; `403` nếu ngoài quyền. Section Finance không nhận Program: `400`. |

`amount`, `total`, `allocated`, `outstanding` và số tiền tổng hợp v2 đều là chuỗi thập phân. VND dùng dạng `"400000"`, USD dùng dạng `"120.50"`. Xác nhận Payment làm tăng thực thu. PaymentAllocation làm giảm công nợ hóa đơn. Tiền đã xác nhận chưa phân bổ hiện riêng và giữ đúng currency. Dashboard đếm học viên theo Student duy nhất, phân biệt thời điểm sự kiện UTC và ngày nghiệp vụ Việt Nam. Quy tắc xử lý xác nhận muộn và khóa kỳ là quyết định nghiệp vụ cần chốt trước M6/M7.

**B6 local.** API thực tế dùng `/api/v2`; nguồn hiện tại không có V1 tài chính. Bảng phí phạm vi Program (không có override lớp); khoảng ngày `[valid_from, valid_to)`. Hóa đơn chụp giá hiệu lực đầu tháng, duy nhất theo Enrollment/kỳ; `PUT /invoices/{id}/discount` dành riêng cho Manager, ghi lý do và người duyệt, chỉ áp dụng khi nháp. POST tạo/phát hành trả `{id}`; GET chi tiết có dòng phí, phân bổ và audit. `state` là draft/issued, `balance_state` là trạng thái công nợ; nếu còn dư sau hạn thì OVERDUE kể cả đã trả một phần. Khi đủ tiền, PAID ưu tiên.

Ghi nhận khoản thu nhận đúng một trong `payer_guardian_id` hoặc `payer_name`; mã chuyển khoản chuẩn hóa/duy nhất theo currency. POST ghi nhận trả `{id,state}`; GET chi tiết có `collected`, `allocated`, `unapplied`; recorded không tính vào thực thu. Cả Finance và Manager có quyền xác nhận thủ công; B6 chưa áp dụng tách người ghi/người xác nhận. Replay của ghi nhận, phát hành, xác nhận và phân bổ chạy trong transaction có khóa DB chung cho writer tài chính. Không có hủy khoản đã xác nhận hoặc tích hợp ngân hàng.

**Lookup V2.** `GET /finance/programs` dùng `tuition_plan.manage`, `/finance/enrollments` dùng `invoice.manage`, `/finance/guardians` dùng `payment.record`, `/finance/invoices` dùng `payment.allocate`. Đây là projection chọn bản ghi dạng `{id,name}` có phân trang, với `q` và bộ lọc hiệu lực tùy route. Lookup hóa đơn chọn hóa đơn đã phát hành và hỗ trợ `currency`. [Finance controller và query](../backend/src/finance.ts) · [DTO V2](../backend/src/finance-dto.ts)

### DTO trả về và ánh xạ dữ liệu

Bảng dưới đây dùng tên DTO mục tiêu cho V1. Phần Finance V2 và Reporting V2 mô tả projection local, với response theo từng route ở bảng V2. Các tên transport v1 quen dùng như `program`, `assigned`, `starts`, `ends` và `note` có adapter sang mô hình dữ liệu. Projection có thể bỏ trường ngoài scope. Body phản hồi thao tác phiên và reset dùng `no-store`. Đầu vào login phải có email hợp lệ và password có giới hạn độ dài. Invite/reset áp chính sách 12–128 ký tự từ thiết kế xác thực. Kiểu ngày giờ và envelope theo quy ước ở trên.

| DTO | Trường mục tiêu |
|---|---|
| PublicCatalogDto, ActorDto, OperatorDto, AuditDto | PublicCatalog gồm `programs:[{id,code,slug,label}],demo,accepting_trials,consent_version`. Actor gồm `id,name,email,role,state`, name lấy từ `display_name`. Operator chỉ gồm `id,name`. Audit gồm `id,action,target_type,target_id,actor_id,at,request_id` và summary được lược trường. |
| LeadSummaryDto, LeadDetailDto | `id,learner_name,program_id,owner_id,status,source,created_at`. Detail thêm `contact_name,channel,availability,consent_version,consented_at,activities,status_history` theo quyền. Lấy tối đa 20 mục gần nhất mỗi tập trong detail. |
| TrialDto, StudentDto, GuardianDto, StudentGuardianDto | Trial gồm `id,lead_id,teacher_id,starts,ends,status,version,outcome?`, projection T bỏ thông tin liên hệ và tham chiếu CRM ngoài nhu cầu dạy. Student gồm `id,name,state,birth_date?`. Guardian gồm `id,name,state,email?,phone?`. Link gồm `student_id,guardian_id,relationship?,linked_at,verified_at?,ended_at?`. |
| TeacherDto, TeacherAvailabilityDto, ProgramDto, LevelDto | Teacher gồm `id,name,state` và `user_id` khi có quyền. Window gồm `id,teacher_id,timezone,weekday,start_minute,end_minute,valid_from,valid_to?`. Program gồm `id,code,slug,label,state,published_at?`. Level gồm `id,program_id,code,label,position,state`. |
| ClassDto, EnrollmentDto, ClassMembershipDto | Class gồm `id,program_id,level_id?,name,capacity,state` và detail có roster tối giản. Enrollment gồm `id,student_id,program_id,lead_id?,start_on,end_on?,state`. Membership gồm `id,enrollment_id,class_id,from_on,to_on?`. |
| ClassSessionDto, SessionChangeDto | Session gồm `id,class_id,teacher_id,schedule_id?,makeup_for_id?,starts,ends,state,version`. Detail thêm roster `[{student_id,name,status?}]` và `note?`. History gồm `id,kind,at,actor_id,reason?,previous,next?` đã lọc. |
| TuitionPlanDto, InvoiceDto, PaymentDto, PaymentAllocationDto | TuitionPlan local gồm `id,program_id,program_name,amount,currency,valid_from,valid_to`. GET chi tiết thêm `history`. Invoice gồm `id,enrollment_id,number?,period,due_on,issued_at?,currency,state,items,total,allocated,outstanding`. Item gồm `id,description,amount,tuition_plan_id?`. Payment gồm `id,payer_guardian_id?,amount,currency,method,reference?,received_on,confirmed_at?,state,allocated,unapplied`. Allocation gồm `id,payment_id,invoice_id,allocation_batch_id,amount,created_at`. `invoice_balances` là mảng `{invoice_id,currency,outstanding}`. |
| DashboardDto, ReportDto | Cả hai trả `{from,to,timezone,cutoff,sections}`. Section chứa `{key,metrics:[{key,value}],charts:[{key,rows:[{label,value}]}],queues:[{key,rows:[{id,label,at,state}]}]}`. Finance thêm `by_currency:[{currency,collected,allocated,outstanding,unapplied,overdue}]`. Số tiền là chuỗi Decimal; `overdue` là số hóa đơn. |

### Định nghĩa KPI áp dụng ở B7

- **Kỳ báo cáo.** Truyền cả `from` và `to` hoặc bỏ cả hai. Tối đa 366 ngày. Khoảng ngày bao gồm cả hai đầu theo `Asia/Ho_Chi_Minh`; SQL dùng mốc UTC từ nửa đêm đầu kỳ đến trước nửa đêm sau cuối kỳ. Nếu kỳ chưa kết thúc, `cutoff` là thời điểm truy vấn và bao gồm giao dịch đã ghi cùng mili giây với mốc đó. Nửa đêm sau cuối kỳ luôn là mốc loại trừ.
- **Tuyển sinh.** Lead mới là Lead được tạo trong kỳ trước `cutoff`. Funnel nhóm tập đó theo trạng thái **hiện tại**, không dựng lại lịch sử trạng thái. Chuyển đổi yêu cầu Enrollment liên kết và sự kiện chuyển sang `ENROLLED` trước `cutoff`; tỷ lệ chia cho số Lead mới trong tập lọc. Tỷ lệ tham dự là số Trial `completed` chia cho `completed + absent`, theo ngày bắt đầu đã đặt; không tính lịch chờ hoặc đã hủy. Mẫu số bằng 0 trả `null`. Tuyển sinh chỉ xem Lead của mình; Manager xem toàn bộ.
- **Học vụ.** Lớp hoạt động = Class `active`. Học viên hoạt động = Student `active` duy nhất có ít nhất một Enrollment hiệu lực hôm nay (`start_on <= hôm nay < end_on`, hoặc chưa có `end_on`). Xu hướng đếm Class duy nhất có buổi không hủy và Student duy nhất bắt đầu Enrollment theo từng ngày. `class_state` lọc lớp và buổi, không lọc KPI hoặc xu hướng Student.
- **Hàng chờ.** Follow-up là Lead chưa đóng/chưa ghi danh còn ngày hẹn; lịch tương lai lấy từ lúc truy vấn đến trước nửa đêm ngày Việt Nam thứ bảy tính từ hôm nay (`hôm nay + 7`). Ngày lọc không đổi các hàng chờ hiện hành, ngoại trừ hóa đơn quá hạn dùng `cutoff`. Mỗi hàng chờ trả tối đa tám dòng đầu, theo thứ tự thời gian; trang đích tiếp tục áp dụng quyền bản ghi. Giáo viên chỉ thấy lịch đã giao cho mình, không có tên hoặc kênh liên hệ của Lead trong projection.
- **Tài chính.** `collected` chỉ cộng Payment được xác nhận từ đầu kỳ đến trước `cutoff`, theo `confirmed_at`, không theo ngày nhận hoặc phân bổ. Công nợ cộng hóa đơn phát hành trước `cutoff` trừ phân bổ đã lập trước `cutoff` từ Payment đã xác nhận trước mốc đó. Khoản quá hạn còn dư và có `due_on` trước ngày chốt nghiệp vụ. `allocated` và `unapplied` là số dư tích lũy tới thời điểm chốt. VND/USD được nhóm riêng. Khoản thu có thể phân bổ cho nhiều chương trình hoặc chưa phân bổ nên không gán thực thu vào một Program.

Chỉ `admissions`, `academics` và `finance` có màn báo cáo; `identity` và `teacher` chỉ có trên Dashboard. B7 không khóa kỳ kế toán và không chuyển đổi client legacy ngoài workspace. [Phạm vi theo vai trò](07_AUTH_RBAC_SECURITY.md)

Với Invoice v2, server chọn TuitionPlan hiệu lực vào ngày đầu kỳ theo chính sách duyệt, ưu tiên ClassMembership hiệu lực nếu Class có plan override. Tạo InvoiceItem snapshot trong cùng transaction. Khi phát hành, khóa Invoice và kiểm tra các dòng còn hợp lệ trước khi đóng băng. `period` là tháng hợp lệ. Tiền tối đa 16 chữ số phần nguyên và tối đa hai chữ số lẻ. VND chỉ chấp nhận số nguyên. V2 chấp nhận chuỗi thập phân dương với `.` làm dấu phân cách và từ chối số mũ hoặc dấu phân nhóm. Với lô phân bổ, yêu cầu 1–100 dòng, không trùng Invoice. Báo lỗi `409 ALLOCATION_LIMIT`, `CURRENCY_MISMATCH` hoặc `INVALID_STATE` theo kết quả transaction. [Dữ liệu và transaction](03_DATABASE_DESIGN.md)

## Probe vận hành

Đề xuất `GET /api/v1/health/live` kiểm tra tiến trình và `GET /api/v1/health/ready` kiểm tra khả năng phục vụ, gồm kết nối MySQL. Proxy hoặc trình giám sát dùng phản hồi `200 {status}` hoặc `503 {status}` đã tối giản. Hạn chế probe nội bộ theo cấu hình hạ tầng. Giữ thời gian chờ ngắn và chỉ ghi chẩn đoán cơ sở dữ liệu trong log có quyền.

## OpenAPI và kiểm thử hợp đồng

Cập nhật OpenAPI cùng thay đổi interface, ghi rõ `operationId`, cookie security scheme, DTO, lỗi, điều kiện quyền, status và phiên bản. Sinh TypeScript transport types từ OpenAPI và dùng chung trong frontend. CI đối chiếu method/path, kiểm tra request/response với dữ liệu tổng hợp và kiểm tra consumer v1 trong thời gian chuyển v2. Ưu tiên `Idempotency-Key` với cùng/khác payload, `401/403/404` theo đối tượng, version cũ, giới hạn trang, nhập sai locale/currency, cùng lúc sửa lịch hoặc phân bổ và số liệu theo vai trò. Xem [kế hoạch kiểm thử](08_TEST_PLAN.md) và [truy vết](11_REQUIREMENTS_TRACEABILITY.md).
