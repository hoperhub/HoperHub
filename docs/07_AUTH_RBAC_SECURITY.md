# 07. Xác thực, phân quyền và bảo mật

**Thiết kế A2 và grant đối chiếu local B8 · 03/12/2026.** Ma trận bên dưới ghi quyền đang cấp trong mã. Scope còn do controller/service thực thi. Chính sách và ADR vẫn chờ phê duyệt, đặc biệt với quyền phát hành, vòng đời phiên và dữ liệu cá nhân. [Grant hiện tại](../backend/src/security.cjs) · [Tiến độ](13_IMPLEMENTATION_PROGRESS.md)

## Xác thực và vòng đời session

| Khía cạnh | Báo cáo khảo sát trước | Đề xuất cho MVP |
|---|---|---|
| Mật khẩu | `scryptSync` với salt riêng, so sánh bằng `timingSafeEqual`. | Dùng scrypt bất đồng bộ cho hash mới, salt ngẫu nhiên riêng mỗi mật khẩu, format có version và tham số. So sánh constant-time. Đo chi phí trên môi trường đích và giới hạn số tác vụ hash đồng thời. Đọc được hash cũ và nâng cấp sau đăng nhập hợp lệ. Đề xuất 12–128 ký tự cho invite và reset, cho phép paste và password manager, giữ tương thích khi login tài khoản cũ. |
| Đăng nhập | `/api/v1/auth/login` xác minh tài khoản active, dùng cùng lỗi cho email sai hoặc mật khẩu sai, tạo session có thời hạn tuyệt đối 8 giờ. | Giữ lỗi chung và tạo token mới sau mỗi lần xác thực. Đề xuất thời hạn tuyệt đối 8 giờ. Idle timeout cần quyết định trước khi thêm trạng thái phiên. Giới hạn độ dài đầu vào trước khi hash và dùng kiểm tra hash giả cho email không tồn tại theo cùng giới hạn tải. |
| Cookie và lưu trữ | Token ngẫu nhiên 32 byte, lưu SHA-256 của token trong `login_sessions`. Cookie `hoper_session` có `Path=/`, `HttpOnly`, `SameSite=Lax` và `Secure` khi cấu hình HTTPS. | Giữ opaque session trong MySQL. Bắt buộc HTTPS/Secure ở staging và production. Cookie host-only, `Path=/`, `Max-Age` khớp hạn phiên, không có `Domain`. Có thể dùng tiền tố `__Host-` sau khi xác nhận đường chuyển tiếp proxy. Cookie phiên chỉ gửi qua biên cần thiết và nằm ngoài local storage. |
| Đăng xuất và thu hồi | Logout xóa session hiện tại. Đổi trạng thái hoặc vai trò xóa session của tài khoản đích. Mỗi yêu cầu kiểm tra trạng thái và thời hạn phía máy chủ. | Giữ kiểm tra này cho cả SSR, API, và từng thao tác nhạy cảm. Sau reset hoặc thay đổi quyền, yêu cầu kế tiếp dùng phiên cũ phải bị từ chối. Dọn session hết hạn theo lịch bảo trì. |
| Mời và phục hồi | Admin tạo lời mời dùng một lần, có thời hạn hai ngày. Chưa thấy reset password trong baseline. | Bổ sung reset request/complete. Phản hồi chung cho mọi email, hạn chế tần suất, gửi liên kết qua kênh đã duyệt. Token ngẫu nhiên được băm, dùng một lần và tách riêng invite/reset. Đề xuất invite 48 giờ, reset 30 phút. Khi cấp lại token cùng loại thì thu hồi token cũ. Tiêu thụ token, lưu hash mới và thu hồi mọi phiên trong cùng transaction. Sau reset, yêu cầu người dùng đăng nhập lại. |

Giữ thời gian phản hồi tương đương khi có thể để giảm khả năng suy ra tài khoản từ login/reset. Link reset dùng origin HTTPS đã cấu hình. Trang reset riêng tư dùng `Referrer-Policy: no-referrer`, `Cache-Control: no-store` và giới hạn script bên thứ ba. Thời hạn reset, email provider và thông báo thay đổi mật khẩu do người vận hành phê duyệt. [OWASP quản lý session](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [OWASP lưu mật khẩu](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [OWASP phục hồi mật khẩu](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

**Hiện thực local.** Identity dùng một `users.role_id`, grant map trong mã và `login_sessions` trong MySQL. scrypt bất đồng bộ, cookie phiên opaque và thời hạn 8 giờ đã có. Invite, reset và quyền động lưu DB thuộc thiết kế; ghi nhận invite ở khảo sát trước chỉ là bằng chứng lịch sử. [Mã xác thực](../backend/src/auth.service.ts) · [Grant map](../backend/src/security.cjs) · [Migration Identity](../backend/mysql/001-foundation.sql)

## RBAC và điều kiện trên tài nguyên

Báo cáo A0 mô tả role đơn trong tài khoản. `admin` là Admin kỹ thuật, `ceo` quản lý nghiệp vụ, `academic` phụ trách học thuật, `admissions` phụ trách tuyển sinh, `finance` phụ trách học phí và `teacher` là giáo viên. Nguồn Growth có `parent`. Đề xuất dùng `UserRole` và `RolePermission` với một role hoạt động cho mỗi user ở P0, giữ mapping hiện hữu. Founder nhận quyền điều hành thông qua role nghiệp vụ đã được duyệt. Tài khoản Admin kỹ thuật mang quyền danh tính và audit trong phạm vi xác định. Mặc định từ chối khi chưa có grant cho phép.

Trình tự mục tiêu là **phiên hoạt động → permission → điều kiện tài nguyên → allowlist trường → nghiệp vụ và audit**. Khóa quyền biểu thị hành động. Các chính sách tài nguyên xác nhận hồ sơ, ngày hiệu lực, liên kết và trường dữ liệu được phép trong danh sách, chi tiết và báo cáo. Điều kiện từ UI chỉ giúp hướng dẫn thao tác. Mọi write xác nhận actor và scope tại máy chủ, trong transaction khi scope có thể đổi.

### Ma trận MVP

**A** = Admin kỹ thuật (`admin`), **M** = Manager/Founder nghiệp vụ (`ceo`), **L** = Academic Lead (`academic`), **O** = Admissions, **F** = Finance, **T** = Teacher. `✓` được cấp trong phạm vi phụ trách, `—` không cấp, `Giới hạn` cần xem cột điều kiện. Mọi role dùng public pages và form nhận đăng ký giống khách truy cập.

| Permission | A | M | L | O | F | T | Giới hạn chính |
|---|---|---|---|---|---|---|---|
| `hub.access` | ✓ | ✓ | ✓ | ✓ | ✓ | — | API vào Hub. |
| `teacher.access` | — | — | — | — | — | ✓ | API vào khu vực giáo viên. |
| `identity.admin`, `audit.read` | ✓ | — | — | — | — | — | API đọc/sửa tài khoản và đọc audit giới hạn. Bảo vệ tài khoản quản trị active cuối. Luồng invite/reset còn đề xuất. |
| `lead.read`, `lead.manage`, `admission.convert` | — | ✓ | — | ✓ | — | — | O theo Lead được giao và hồ sơ liên quan. M phân công Lead mới. Convert kiểm tra điều kiện Lead và ghi lịch sử. |
| `lead.assign` | — | ✓ | — | — | — | — | Chỉ Manager phân công Lead. |
| `trial.read` | — | ✓ | ✓ | ✓ | — | Giới hạn | T chỉ buổi được giao, với số trường tối thiểu. |
| `trial.manage` | — | ✓ | — | ✓ | — | — | Quyền L can thiệp lịch thử còn chờ quyết định. |
| `student.read` | — | ✓ | Giới hạn | ✓ | — | — | L dùng projection cho học thuật. T lấy roster từ lớp hoặc buổi được giao. F dùng projection từ chứng từ và Enrollment. |
| `student.manage`, `guardian.manage` | — | ✓ | — | ✓ | — | — | Cho phép trường hồ sơ, liên kết và quan hệ đã duyệt. |
| `people.relationship.manage` | — | ✓ | — | ✓ | — | — | Tạo, sửa và kết thúc liên kết Student–Guardian theo scope cả hai hồ sơ. |
| `guardian.read` | — | ✓ | — | ✓ | — | — | Hạn chế thông tin liên hệ theo nghiệp vụ. F chỉ thấy dữ liệu người trả trong phạm vi chứng từ. |
| `teacher.read` | — | ✓ | ✓ | Giới hạn | — | Giới hạn | O thấy hồ sơ tối thiểu cho đặt lịch. T thấy thông tin hồ sơ của chính mình nếu cần dùng màn hình này. |
| `teacher.manage` | — | ✓ | ✓ | — | — | — | Sửa hồ sơ và lịch rảnh. Quản lý trạng thái tài khoản vẫn dùng `identity.admin`. |
| `teacher.availability.read` | — | ✓ | ✓ | — | — | Giới hạn | Teacher chỉ đọc lịch rảnh của chính mình. |
| `catalog.read` | — | ✓ | ✓ | ✓ | — | — | Finance dùng projection riêng qua V2, public dùng catalog công khai. |
| `catalog.manage`, `class.manage` | — | ✓ | ✓ | — | — | — | Program, Level, Class và phân công giáo viên. |
| `class.read` | — | ✓ | ✓ | ✓ | — | Giới hạn | T xem lớp có phân công hiệu lực. Roster chỉ có học viên thuộc phạm vi. |
| `enrollment.read` | — | ✓ | ✓ | Giới hạn | — | — | O chỉ đọc hồ sơ thuộc phạm vi tuyển sinh. Finance tra dữ liệu cần cho hóa đơn qua `GET /api/v2/finance/enrollments` với `invoice.manage`. |
| `enrollment.place` | — | ✓ | ✓ | ✓ | — | — | Kiểm tra scope, ngày, Program, sức chứa và lịch sử lớp. |
| `schedule.read` | — | ✓ | ✓ | — | — | Giới hạn | T chỉ đọc buổi được giao hoặc dạy thay. O đọc lịch thử qua `trial.read`. |
| `schedule.manage` | — | ✓ | ✓ | — | — | — | Quản lý lịch, học bù, thay người dạy và lịch sử thay đổi trong scope học thuật. |
| `attendance.write`, `lesson_note.write` | — | ✓ | ✓ | — | — | Giới hạn | T chỉ buổi được giao và roster hợp lệ, theo version. |
| `tuition_plan.manage` | — | ✓ | — | — | ✓ | — | Xem và tạo bảng phí trong phạm vi phụ trách. |
| `invoice.read` | — | ✓ | — | — | ✓ | — | Xem số dư và chứng từ. |
| `invoice.manage` | — | ✓ | — | — | ✓ | — | Lập và phát hành Invoice. |
| `invoice.discount.approve` | — | ✓ | — | — | — | — | Manager duyệt giảm giá trên hóa đơn nháp và ghi lý do. |
| `payment.read` | — | ✓ | — | — | ✓ | — | Xem khoản thu, lô phân bổ và số liệu đối soát. |
| `payment.record` | — | ✓ | — | — | ✓ | — | Tạo Payment recorded. |
| `payment.confirm` | — | ✓ | — | — | ✓ | — | Xác nhận khoản đã ghi. Có thể thêm điều kiện người xác nhận khác người ghi sau khi duyệt. |
| `payment.allocate` | — | ✓ | — | — | ✓ | — | Kiểm scope của cả Payment và tất cả Invoice thuộc lô. |
| `dashboard.read` | Giới hạn | ✓ | Giới hạn | Giới hạn | Giới hạn | Giới hạn | A thấy số liệu danh tính, L thấy học thuật, O thấy tuyển sinh, F thấy tài chính, T thấy lịch được giao. |
| `report.read` | — | ✓ | Giới hạn | Giới hạn | Giới hạn | — | Áp dụng đúng nhóm dữ liệu và lọc lại mỗi chi tiết. |

**Teacher–Class.** Lấy `Teacher.user_id` từ actor đăng nhập và yêu cầu hồ sơ Teacher active. Khi đọc lớp, yêu cầu phân công hiệu lực ngày hiện tại. Khi đọc hoặc ghi buổi, chỉ cho Teacher có ID khớp `ClassSession.teacher_id` được phép thao tác theo phạm vi đã duyệt. Giáo viên dạy thay chỉ có quyền trên buổi được chỉ định. Buổi hủy từ chối ghi, buổi đã diễn ra dùng cửa sổ sửa do học thuật phê duyệt. Trong transaction, kiểm lại actor, assignment của buổi, version và roster theo ngày buổi học. API trả ID và tên hiển thị cần thiết, trạng thái chuyên cần và ghi chú được phép. Thông tin liên hệ Guardian, hồ sơ CRM và học phí nằm ngoài phạm vi này. Chưa chốt thời hạn truy cập buổi đã dạy sau khi phân công kết thúc.

**Admissions.** Phạm vi đề xuất là Lead đang được giao cho O và các bản ghi liên quan mà policy cho phép. Quản lý phân công Lead chưa có owner. Khi chuyển đổi hoặc gắn Guardian có sẵn, kiểm tra cả Student và Guardian phía máy chủ. Danh sách, `total`, search và drill-down dùng cùng scope, kể cả khi client gửi ID hợp lệ.

**Student–Guardian.** Liên kết nhiều-nhiều phục vụ nghiệp vụ nội bộ trong P0. P1 mới xem xét quyền `portal.guardian.read` chỉ với Student có liên kết đã xác minh và chưa hết hiệu lực. Quyền `portal.student.read` kiểm tra liên kết User–Student đã xác minh. Parent hoặc Student nhận projection riêng với các quyền portal tương ứng. Tắt route, tác vụ và navigation P1 theo cấu hình P0. Việc thu hồi liên kết có hiệu lực trên yêu cầu tiếp theo.

**Tài chính.** Backend kiểm tra riêng quyền phát hành Invoice, ghi nhận, xác nhận và phân bổ Payment. Khoản thu đã xác nhận chỉ được phân bổ cùng currency, sau khi khóa các đối tượng và kiểm tra số dư. Các điều chỉnh giữ lịch sử, actor, lý do và dữ liệu trước/sau cần thiết. Cơ chế người xác nhận khác người ghi nhận có thể bật sau khi xác định quy trình và nhân sự. Kiểm tra quyền với tổng số, trang chi tiết và bất kỳ dữ liệu xuất nào.

## CSRF, revocation và kiểm soát request

| Loại request | Chính sách A2 |
|---|---|
| GET/HEAD và probe | Chỉ đọc. `GET /auth/csrf` yêu cầu session active, trả token với `no-store`. Cookie được kiểm tra lại khi truy cập dữ liệu riêng tư. |
| Browser write dùng session, gồm logout | Yêu cầu `Origin` khớp chính xác origin HTTPS cấu hình và `X-CSRF-Token`. Origin thiếu, null hoặc khác origin trả `403 CSRF_REJECTED`. Token được tạo server-side bằng HMAC từ `Session.csrf_nonce` với bí mật riêng theo môi trường, so sánh constant-time, chỉ hiệu lực với session hiện tại. Client lấy token cùng origin và giữ trong bộ nhớ. |
| Write public hoặc dùng token độc lập | Login, intake, nhận invite và reset yêu cầu JSON, đúng Origin và rate limit. Invite/reset xác minh thêm token theo đúng loại, thời hạn và lần sử dụng. Các route này chỉ dùng dữ liệu của request/token cho thao tác. |
| Proxy Next.js | Chỉ chuyển cookie, Origin, CSRF token và header cần thiết sang NestJS qua mạng riêng. Lấy địa chỉ client qua proxy được tin cậy và chuẩn hóa header ở biên. SSR read chuyển session để lấy projection riêng tư. P0 dùng cùng origin. |

Sau login luôn cấp session và CSRF nonce mới. Logout đặt `revoked_at` rồi xóa cookie theo cùng Path. Reset, khóa user hoặc đổi role thu hồi mọi session của user trong transaction, quyền mới có hiệu lực ở request tiếp theo. Khi đổi grants của role, lookup lại quyền hoặc thu hồi các session bị ảnh hưởng theo luồng quản trị đã duyệt. Mutations nhạy cảm kiểm tra lại session và grant trước ghi. Cấp lại link, khóa tài khoản hoặc reset thành công vô hiệu hóa token chưa dùng bị ảnh hưởng. Bảo vệ Admin active cuối trong transaction để hai thao tác đồng thời giữ đúng invariant.

## Kiểm soát biên và dữ liệu nhạy cảm

| Rủi ro | Kiểm soát đề xuất | Kiểm thử cần có |
|---|---|---|
| Request giả mạo qua trình duyệt | Same-origin proxy. Kiểm tra `Origin` với `HOPER_ORIGIN` cho thao tác thay đổi. Áp chính sách Origin và token theo bảng trên. `SameSite` bổ trợ tuyến phòng vệ. Thay đổi proxy, web client và API cùng lúc. | Origin sai hoặc token không hợp lệ bị từ chối. Client cùng origin lưu bình thường. |
| Nội dung người dùng trở thành mã trình duyệt | Render ghi chú dạng text với React, validate URL theo đích được phép, giới hạn render HTML trực tiếp. Dùng CSP, `frame-ancestors` và các security header với giá trị đã thử trên staging. | Ghi chú và tên có ký tự đặc biệt hiển thị thành text, link sử dụng scheme được phép, form vẫn hoạt động dưới CSP. |
| DTO sai hoặc SQL không an toàn | DTO allowlist theo thao tác, giới hạn body, mảng, số trang và khoảng ngày, SQL parameterization. Với giá trị động như cột sort, dùng bảng ánh xạ cố định. | Từ chối field quyền ngoài DTO, ID không hợp lệ và phạm vi truy vấn quá lớn. |
| Đăng nhập/reset hoặc form bị gửi dồn | Khảo sát trước ghi nhận giới hạn in-memory cho login, invite và intake. Đề xuất giới hạn theo tài khoản và IP đã xác định qua proxy tin cậy, với giới hạn toàn hệ thống ở biên và `429` khi vượt. Bổ sung reset, theo dõi chặn nhầm, dùng giới hạn dùng chung khi chạy nhiều instance. | Thử vượt ngưỡng trên staging và kiểm tra tài khoản hợp lệ có thể tiếp tục sau thời gian chờ. |
| Lộ hồ sơ học viên | Giảm trường intake, quản lý consent version, tách projection public và nội bộ, loại dữ liệu cá nhân khỏi telemetry, sử dụng dữ liệu giả cho CI/demo. | Tài khoản teacher không đọc được Guardian hoặc học viên ngoài buổi, receipt không chứa dữ liệu cá nhân, môi trường test chỉ chứa fixture. |
| Lộ bí mật | Chỉ tiến trình server đọc biến DB và email, dùng secret store theo môi trường, tách tài khoản app và migration có quyền tối thiểu, và luân chuyển credential khi cần. Private networking và TLS được xác minh. | Kiểm tra cấu hình build và log không lộ bí mật, staging dùng DSN riêng. |
| Hành động nhạy cảm thiếu dấu vết | Audit actor hoặc system, action, entity, thời điểm UTC, request ID, reason và trường thay đổi phù hợp. Thu hồi phiên, chuyển đổi Lead, sửa lịch/điểm danh, cấp quyền và tài chính phải truy được qua audit. | Một write phát sinh đúng audit, transaction rollback không để lại dấu vết hành động thành công giả, audit ngoài scope bị chặn. |

### Ngưỡng khởi điểm và secret

Thông số dưới đây là đề xuất cho staging. Điều chỉnh theo tải và kết quả kiểm thử, dùng bộ đếm chia sẻ trước khi chạy nhiều instance. Áp cả giới hạn toàn hệ thống và giới hạn theo nguồn.

| Nghiệp vụ | Ngưỡng khởi điểm | Xử lý |
|---|---|---|
| Login | 10 lần trong 10 phút mỗi IP và 5 lần trong 10 phút mỗi email chuẩn hóa | Dùng cùng cách tính cho tài khoản không tồn tại. `429` với `Retry-After`. |
| Reset request | 5 lần trong 15 phút mỗi IP, tối đa 3 lần gửi trong một giờ mỗi email | Giữ `202` chung khi chặn gửi theo email. Chặn theo IP trả `429`. Với accept invite và reset complete, đặt thêm giới hạn 10 lần trong 15 phút mỗi IP. |
| Trial intake | 10 lần trong 10 phút mỗi IP và ngưỡng tổng tại proxy | Dùng DTO, consent và idempotency cùng rate limit. Khi vượt trả `429`, client giữ key để retry sau. |

Lấy DB credential, khóa HMAC CSRF và credential email từ secret store hoặc cơ chế inject cấu hình của môi trường. Tách secret dev, staging, production và tài khoản DB runtime/DDL. Startup kiểm tra đã cấp các giá trị bắt buộc bằng thông báo đã lược dữ liệu. Biến đưa vào browser chỉ chứa cấu hình công khai. Xác định người được đọc, lịch luân chuyển và cách thay key. Khi đổi khóa CSRF, client lấy token mới từ phiên hiện tại theo chính sách triển khai.

### Audit và nghiệm thu

Ghi audit riêng cho khóa/đổi role, sự kiện phiên và reset, chuyển đổi Lead, xếp lớp hoặc đổi lịch, ghi chuyên cần và các bước Invoice/Payment. Giao dịch thành công lưu actor, action, đích, request ID và thay đổi tối thiểu trong cùng transaction. Lỗi xác thực và từ chối quyền có telemetry bảo mật đã lược PII ngoài giao dịch nghiệp vụ. Chỉ endpoint `audit.read` cho Admin đã cấp quyền lấy projection. Giới hạn truy vấn và thời gian lưu theo loại sự kiện.

Kiểm thử deny theo role, ID ngoài scope và quyền trường, thu hồi ở request kế tiếp, CSRF thiếu/sai/đúng, thay giáo viên giữa hai buổi, reset dùng lại và giới hạn theo tài khoản không tồn tại. Tách thử xác nhận Payment và phân bổ khỏi quyền ghi nhận, rồi đối chiếu tổng báo cáo với các dòng user được đọc. [Kế hoạch kiểm thử](08_TEST_PLAN.md) · [Ma trận truy vết](11_REQUIREMENTS_TRACEABILITY.md)

Giữ nguyên tắc lược bỏ token, cookie, mật khẩu, ghi chú riêng tư, email và điện thoại khỏi request log. Chỉ dùng dữ liệu nhạy cảm trong audit nếu mục đích và phạm vi truy cập đã duyệt. Hoper cần xác định thời gian lưu, ảnh hưởng khi lưu trữ hồ sơ, xử lý yêu cầu chỉnh sửa/ẩn danh, và đầu mối khi phát hiện sự cố. Hồ sơ học phí và chuyên cần giữ lịch sử phù hợp với chính sách được phê duyệt. Xem [lưu trữ và lịch sử dữ liệu](03_DATABASE_DESIGN.md), [các trường hợp kiểm thử](08_TEST_PLAN.md) và [quyết định còn mở](12_ARCHITECTURE_DECISIONS.md).
