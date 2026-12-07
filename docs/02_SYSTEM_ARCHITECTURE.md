# 02 · Kiến trúc hệ thống

**A1 · Đề xuất để duyệt · 02/12/2026.** Phạm vi P0 dùng tám module từ yêu cầu A0 và mã roadmap trong ma trận. Đối chiếu PRD gốc và checkout là điều kiện ra M0. [Kế hoạch](01_PROJECT_PLAN.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)

## 1. Hiện trạng và hướng phát triển

Workspace hiện chạy một ứng dụng Next.js App Router và một API NestJS bằng TypeScript trong npm workspaces. Next.js chuyển tiếp cùng origin tới `/api/v1` cho nghiệp vụ lõi và `/api/v2` cho tài chính/báo cáo. Điểm vào Nest là [main.ts](../backend/src/main.ts), kết nối do [database.ts](../backend/src/database.ts) quản lý, migration 001–007 và ledger chạy riêng qua [migrate.mjs](../backend/scripts/migrate.mjs). Kiến trúc B1–B8 đã có bằng chứng local. [Tiến độ](13_IMPLEMENTATION_PROGRESS.md)

API hiện tổ chức theo các phần Identity, Public Intake, Admissions, People, Academic, Finance và Reporting trong một tiến trình NestJS. Sơ đồ và cây thư mục dưới đây mô tả hướng tổ chức đích. Không dùng chúng làm inventory của mã. [ADR-01–ADR-04](12_ARCHITECTURE_DECISIONS.md)

**Ranh giới vận hành pilot.** Giữ Next.js proxy cùng origin và một tiến trình NestJS với MySQL. Public Intake, Admissions, People và Academic có thể phối hợp qua service nội bộ. Conversion có lớp dùng một giao dịch để đồng bộ Lead, hồ sơ, Enrollment và Membership. Reporting đọc projection theo quyền. Đo lock wait của Academic và Finance trước khi thay đổi phạm vi khóa hoặc thêm worker. [Admissions](../backend/src/admissions.ts) · [Finance](../backend/src/finance.ts)

## 2. System Context Diagram

```mermaid
flowchart LR
  Visitor["Khách truy cập"] -->|Tìm hiểu, đăng ký học thử| Hub["Hoper Hub"]
  Office["Admin, quản lý, tuyển sinh, học vụ, học phí"] -->|Vận hành theo quyền| Hub
  Teacher["Giáo viên"] -->|Lịch dạy, điểm danh và nhật ký| Hub
  Hub -->|Gửi liên kết khôi phục dự kiến| Mail["Dịch vụ email"]
  Parent["Phụ huynh và học viên"] -.->|Cổng P1| Hub
```

Hoper Hub quản lý quy trình từ Lead đến thu học phí. Tài khoản vận hành dùng HTTPS qua một public origin. Với P0, nhân viên xử lý dữ liệu Guardian qua Hub, giáo viên truy cập lớp và buổi được giao. Quyền cổng gia đình thuộc P1.

## 3. Container và component

```mermaid
flowchart TB
  Browser["Trình duyệt"] -->|HTTPS| Proxy["Reverse proxy và TLS"]
  Proxy --> Web["Next.js App Router"]
  subgraph WebLayers["Web"]
    Pages["Public, auth, Hub và Teacher"]
    Client["Form, bảng, lịch và API client"]
    Pages --> Client
  end
  Web --> Pages
  Client -->|API cùng origin| Bridge["Next.js API proxy"]
  Pages -->|Đọc từ server, chuyển tiếp session| API["NestJS REST"]
  Bridge --> API
  API --> Handler["Controller, DTO, permission và resource policy"]
  Handler --> Service["Application service và quy tắc nghiệp vụ"]
  Service --> Store["Data access, transaction và Audit"]
  Store --> DB[("MySQL 8.4 riêng tư")]
  API --> Ops["Log, metrics và health"]
```

**Biên trách nhiệm.** Next.js sở hữu điều hướng, trải nghiệm song ngữ, form, bảng, lịch và trạng thái tải. NestJS xác thực, phân quyền, kiểm tra đầu vào, điều phối transaction và trả DTO. MySQL thực thi khóa, quan hệ, kiểm tra và tính nhất quán. Reports đọc dữ liệu đã giới hạn theo quyền, tổng hợp từ bản ghi gốc và phân tách tiền tệ. [Database design](03_DATABASE_DESIGN.md) · [API specification](04_API_SPECIFICATION.md)

### Một ứng dụng Next.js hay tách public site

| Phương án | Ưu điểm | Chi phí và điều kiện |
|---|---|---|
| Một Next.js app với route groups · Đề xuất P0 | Chung triển khai, UI tokens, cấu hình locale và public origin. Proxy cùng địa chỉ giữ tích hợp cookie gọn. | Website và Hub phát hành cùng nhau. Phải tách layout, caching và quyền rõ ở ranh giới server. |
| Public app và Hub app riêng | Có thể phát hành độc lập, cách ly tải và cấu hình cache theo nhóm vận hành. | Tăng việc cấu hình domain, proxy, preview, dùng chung UI và kiểm thử authentication. Xem lại khi có nhóm vận hành riêng hoặc tải cần tách. |

### Route groups và phân lớp frontend

- `(public)/[locale]` phục vụ `/vi` và `/en` bằng nội dung đã duyệt. Chỉ cache dữ liệu công khai. Giữ đường dẫn đã xác minh hoặc thêm redirect có kiểm thử. `(auth)/` phục vụ login, invite và reset.
- `(workspace)/hub` phục vụ staff, với nhóm trang quản trị dưới `/hub/admin`. Layout kiểm tra session và dựng điều hướng theo quyền. Dùng server rendering cho dữ liệu khởi tạo khi phù hợp, client state cho tương tác và URL cho bộ lọc.
- `(workspace)/teacher` có layout riêng cho lịch, lớp, roster và điểm danh trên điện thoại. Trang và dữ liệu riêng tư dùng `Cache-Control: no-store`. UI phản ánh quyền và NestJS thực thi quyền khi đọc hoặc ghi.
- Dùng API client chung cho lỗi có cấu trúc, hủy request và thao tác gửi lại có idempotency. Thêm TypeScript khi đổi logic có hợp đồng. Dùng lại component hiện tại. Chỉ thêm Tailwind, shadcn/ui, Lucide, TanStack Query/Table, React Hook Form hoặc Zod khi có màn hình và nhu cầu cụ thể. [UI/UX](05_UI_UX_DESIGN.md) · [Sitemap và flows](06_SITEMAP_USER_FLOWS.md)

## 4. Biên module và dependency

```mermaid
flowchart TD
  Routes["NestJS controllers, DTO và guards"] --> Identity["Identity"]
  Routes --> Admissions["Admissions"]
  Routes --> Directory["Directory"]
  Routes --> Academics["Academics"]
  Routes --> Finance["Finance"]
  Routes --> Reports["Reports"]
  Admissions --> Leads["Lead và TrialBooking"]
  Admissions --> People["Student, Guardian và Teacher"]
  Admissions --> Enrollment["Enrollment và ClassMembership"]
  Directory --> People
  Academics --> Enrollment
  Academics --> People
  Academics --> Catalog["Program và Level"]
  Leads --> Catalog
  Leads --> People
  Academics --> Calendar["Kiểm tra xung đột lịch"]
  Leads --> Calendar
  Finance --> Enrollment
  Reports --> Views["Read projections được giới hạn quyền"]
  Identity --> Shared["Transaction, Audit và Request Context"]
  Admissions --> Shared
  Academics --> Shared
  Finance --> Shared
```

| Biên module | Trách nhiệm | Hợp đồng qua biên |
|---|---|---|
| Identity | Tài khoản, phiên, vai trò, lời mời và khôi phục | Trả actor và permission. Access policy nhận actor, action và resource. |
| Admissions | Lead, tư vấn, TrialBooking và chuyển đổi | Điều phối tạo hoặc liên kết Student, Guardian và Enrollment trong một transaction. |
| Directory | Hồ sơ Student, Guardian, Teacher và liên kết Guardian | Tách DTO nghiệp vụ, danh sách lớp và thông tin công khai theo trường dữ liệu. |
| Academics | Program, Level, Class, Enrollment, ClassMembership, ClassSchedule, ClassSession và Attendance | Xuất truy vấn ghi danh, giáo viên hiệu lực, roster theo buổi và báo trùng lịch. |
| Finance | TuitionPlan, Invoice, Payment và PaymentAllocation | Đọc tham chiếu từ Enrollment. Viết hóa đơn và phân bổ dưới khóa có phạm vi. |
| Reports | Dashboard, báo cáo theo kỳ, truy vấn chi tiết | Đọc projection với chính sách theo vai trò. Không sửa dữ liệu ở module nguồn. |
| Infrastructure | MySQL pool, transaction, cấu hình, audit, request ID và đo lường | API nhỏ. Policy, audit interface và helper giao dịch có thể dùng chung. |

Controller xử lý HTTP và validation DTO. Guard xác định actor và quyền thao tác. Application service áp dụng resource policy, điều phối nghiệp vụ và mở transaction. Repository thuộc module sở hữu dữ liệu, dùng bind parameters và nhận transaction context hiện hành. Khi chuyển Lead, Admissions gọi hợp đồng của Directory và Academics trong cùng transaction để liên kết hồ sơ, tạo Enrollment và ghi audit. Các module chỉ chia sẻ interface cần thiết. Truy vấn xung đột lịch có một implementation cho Admissions và Academics, dùng chung quy ước khóa khi ghi.

Lớp `common/` chứa request context, error filter, guard nền và kiểu dùng chung. Lớp `infrastructure/` chứa config, MySQL pool, transaction adapter, audit, mail adapter và observability. Module giữ DTO, policy tài nguyên, quy tắc nghiệp vụ và SQL theo dữ liệu mình sở hữu. Reports dùng read projection có giới hạn quyền, với định nghĩa KPI dùng chung cho tổng hợp và drill-down.

## 5. Data Flow Diagram · Đăng ký học thử

```mermaid
flowchart LR
  User["Khách chọn chương trình"] --> Form["Form tiếng Việt hoặc English"]
  Form -->|payload và Idempotency-Key| API["POST /api/v1/public/trial-requests"]
  API --> Gate["Kiểm tra đầu vào, giới hạn tần suất và đồng ý"]
  Gate -->|hợp lệ| Tx["Transaction tạo Lead, lưu lần gửi và Audit"]
  Gate -->|cần sửa| Errors["Thông báo lỗi theo trường hoặc lỗi chung"]
  Tx --> DB[("MySQL")]
  Tx --> Ack["Mã tiếp nhận"]
  DB --> Views["Danh sách Lead giới hạn theo quyền"]
  Ack --> Form
  Errors --> Form
  Views --> Staff["Nhân viên tuyển sinh"]
```

Một request có thể được gửi lại sau khi kết nối ngắt. Dùng cùng khóa và payload để lấy lại mã tiếp nhận. Chỉ trả trường công khai trong xác nhận. Thông tin liên hệ và dữ liệu học viên hiện ở workspace theo quyền. Nội dung chính sách đồng ý cần được Hoper duyệt trước khi thu dữ liệu thật.

## 6. API, authentication và lỗi

- **REST.** Giữ `/api/v1`, tên resource, kiểu dữ liệu và semantics đã xác minh. Chỉ thêm `/api/v2` khi hành vi Finance và báo cáo liên quan đã được duyệt và có thay đổi hợp đồng. Cập nhật proxy, client, OpenAPI và contract test trong cùng thay đổi. Danh sách áp dụng scope trước phân trang. Thao tác ghi cần retry dùng `Idempotency-Key` và fingerprint của DTO trong cùng transaction. [API](04_API_SPECIFICATION.md)
- **Phiên và quyền.** Đề xuất cookie `HttpOnly`, `Secure` trên HTTPS và `SameSite=Lax` nếu phù hợp luồng đã xác minh. API lưu hash opaque token, kiểm tra tài khoản hoạt động, hết hạn và thu hồi. Invite/reset dùng token một lần và hết hạn, reset trả thông báo chung và thu hồi phiên theo chính sách. Kiểm tra Origin và CSRF token ràng buộc với phiên trên browser write có xác thực. Proxy chuyển tiếp cookie tới API tin cậy. Guard kiểm tra quyền thao tác, policy xác định hồ sơ và trường được truy cập. Giới hạn tần suất ở public intake, login và reset. [Auth và RBAC](07_AUTH_RBAC_SECURITY.md)
- **Lỗi và request ID.** Error filter giữ `code` và `message`, thêm `requestId` và `fields` khi phù hợp hợp đồng. Proxy chuyển tiếp hoặc tạo request ID ở biên tin cậy, trả `X-Request-ID` cho client và dùng cùng mã trong log. DTO sai trả `400`, phiên thiếu hoặc hết hạn trả `401`, thiếu quyền hoặc hồ sơ ngoài scope áp dụng `403` hoặc `404` theo chính sách, xung đột hay version cũ trả `409`. Client ánh xạ mã lỗi sang thông báo theo locale. Thông điệp 5xx công khai dùng nội dung chung. [Hợp đồng lỗi](04_API_SPECIFICATION.md)
- **Ranh giới P0.** Nguồn khảo sát có route Growth và Scale, đồng thời khởi động worker trong backend. Đề xuất kiểm soát cả đăng ký route, điều hướng và việc chạy nền bằng cấu hình phát hành. P1/P2 có thể tồn tại trong nguồn và schema song chỉ mở sau nghiệm thu của phase tương ứng.

## 7. Dữ liệu, ORM và triển khai an toàn

Ưu tiên MySQL 8.4, `mysql2` và SQL ledger nếu M0 xác minh đúng baseline. Cách này bảo toàn SQL và migration hiện có, đổi lại team quản lý mapping kiểu thủ công. Tập trung typed repository ở phần thay đổi. Prisma có lợi cho CRUD và kiểu sinh tự động. Nếu cần đánh giá, dùng schema cách ly để kiểm tra introspection, generated columns, ràng buộc, Decimal, lock/transaction và baseline ledger. Chỉ định một cơ chế làm chủ migration. [Thiết kế dữ liệu](03_DATABASE_DESIGN.md) · [ADR-04](12_ARCHITECTURE_DECISIONS.md#adr-04--mysql-mysql2-và-prisma)

### Trình tự phát hành

1. Ở M1, kiểm tra boot và chạy CI bằng fixture trên schema cách ly. Dùng cùng artifact theo commit cho staging và production. Reverse proxy terminate TLS. NestJS và MySQL chạy trên mạng riêng, với database credentials riêng cho từng môi trường.
2. Sau khi xác minh ledger, tách DDL sang bước release chạy một lần bằng tài khoản có quyền phù hợp. Kiểm tra checksum và backup trước khi đổi schema. Tài khoản runtime có quyền tối thiểu. Liveness kiểm tra tiến trình, readiness kiểm tra kết nối MySQL và phiên bản schema.
3. Với thay đổi có dữ liệu cũ, triển khai kiểu expand–backfill–switch. Đối soát staging trước khi chuyển traffic, kiểm tra health và luồng P0, rồi chuyển từng consumer. Khi đổi quy tắc ghi tài chính, chỉ mở một đường ghi có thẩm quyền.
4. Nếu rollout lỗi, dừng chuyển traffic. Quay về artifact cũ khi còn tương thích schema. Nếu đã đổi quy tắc ghi, tạm khóa đường ghi liên quan, bảo toàn giao dịch phát sinh rồi đối soát trước khi mở lại. Diễn tập restore trong môi trường cách ly. [Triển khai](10_DEPLOYMENT_PLAN.md)

Log JSON chứa request ID, release, route mẫu, status, thời lượng và mã lỗi. Lược bỏ cookie, token, mật khẩu, dữ liệu định danh và body nhạy cảm. Audit nghiệp vụ ghi actor và hành động, có quyền đọc và retention riêng. Theo dõi p95, 5xx, pool, lock wait và backup. Đo trước khi tăng tài nguyên. [Kế hoạch kiểm thử](08_TEST_PLAN.md) · [Triển khai](10_DEPLOYMENT_PLAN.md)

| Quyết định kỹ thuật | Cách tiến hành |
|---|---|
| NestJS + TypeScript | Di chuyển dần từ JS khi sửa biên có hợp đồng. Giữ handler ổn định và kiểm thử trước khi chuyển. |
| REST và OpenAPI | Giữ hợp đồng hiện hữu, bổ sung DTO và kiểm tra parity. Sinh kiểu frontend từ OpenAPI đã duyệt khi luồng build sẵn sàng. |
| Vận hành | Dùng một web, một API, một MySQL. Bổ sung hạ tầng chỉ khi số liệu tải hoặc độ tin cậy chỉ ra phụ thuộc cụ thể. |

## 8. Cấu trúc thư mục đề xuất

Cây dưới đây là đích chuyển dần sau M0. Giữ tên thư mục và entrypoint cũ trong giai đoạn chuyển nếu checkout khớp báo cáo. Route groups là phần tổ chức nội bộ của App Router.

```text
frontend/
  app/
    (public)/
      [locale]/
        trial/page.tsx
    (auth)/
      login/page.tsx
    (workspace)/
      hub/
        admin/users/page.tsx
      teacher/
        schedule/page.tsx
    api/[...path]/route.ts
  features/
    admissions/
    academics/
    finance/
  components/
  lib/api/
backend/
  index.js                    # Entry point trong giai đoạn chuyển tiếp
  src/
    app.module.ts
    common/
      auth/
      errors/
      request-context/
    infrastructure/
      config/
      database/
      audit/
      mail/
    modules/
      identity/
      admissions/
        admissions.module.ts
        admissions.controller.ts
        admissions.service.ts
        admissions.repository.ts
        dto/
        policies/
      directory/
      academics/
      finance/
      reports/
  mysql/
  test/
docs/
  00_DOCS_INDEX.md
  openapi.json
```

OpenAPI được sinh tại `/api/docs-json` khi Nest chạy ở chế độ phát triển. Đối chiếu operation và DTO với controller hiện tại. [Chuẩn phát triển](09_DEVELOPMENT_STANDARDS.md) · [Nhật ký quyết định](12_ARCHITECTURE_DECISIONS.md)
