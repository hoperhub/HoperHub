# Tiêu chuẩn phát triển Hoper Hub

**Đề xuất áp dụng · 03/12/2026.** Workspace đã có TypeScript, lockfile và test chạy local. Baseline Git, bộ lint và CI vẫn chưa được thiết lập hoặc xác minh. [Tiến độ](13_IMPLEMENTATION_PROGRESS.md#rà-soát-chất-lượng-b8)

## Mỗi phiên làm việc

1. Đọc [chỉ mục](00_DOCS_INDEX.md), [tiến độ](13_IMPLEMENTATION_PROGRESS.md), [kế hoạch](01_PROJECT_PLAN.md) và mã truy vết của phần việc. Tìm `AGENTS.md`, README, contract và caller thực tế trong checkout được duyệt.
2. Kiểm tra Git và phân biệt thay đổi đã có với phần việc của phiên. Khi gặp bản mã ngoài Git, báo và xác nhận cách bảo toàn trước thao tác có thể ghi đè. Giữ hành vi đang dùng của client.
3. Nối thay đổi từ request qua service, DB và UI. Tận dụng logic hiện có. Dùng helper mới khi làm rõ ranh giới nghiệp vụ hoặc loại trùng lặp thực tế.
4. Thực thi các phép thử phù hợp trong môi trường tách biệt và ghi đúng điều đã chạy. Cập nhật tài liệu và traceability cùng thay đổi có ảnh hưởng.

## Tổ chức và đặt tên

| Phạm vi | Quy ước |
|---|---|
| TypeScript | Dùng kiểu cụ thể ở biên API và nullable rõ. Validate đầu vào trước khi thu hẹp kiểu. Type transport sinh từ OpenAPI khi có pipeline. Tăng coverage dần trên module thay đổi và giữ tương thích JS/JSX đang có. |
| Tệp TypeScript | Tên feature hoặc function dùng kebab-case. NestJS theo `*.controller.ts`, `*.service.ts`, `*.module.ts`, `*.dto.ts` khi tách module. Kiểm thử theo quy ước công cụ và giữ được khả năng tìm file. |
| Component và Next.js | Tên component PascalCase, hook bắt đầu bằng `use`. Route giữ tên quy ước App Router như `page`, `layout`, `route`. Tệp page chủ yếu nối route và feature. Mở rộng `frontend/features/<domain>` khi có logic đủ lớn. |
| NestJS | Hướng tổ chức `backend/src/modules/<domain>` theo A1. Giữ entrypoint và vị trí đã xác minh trong giai đoạn chuyển. Controller giao tiếp HTTP, DTO kiểm tra đầu vào, service điều phối, data access quản lý SQL. Biên domain nhận actor hoặc policy context. |
| Tooling | Giữ package manager, lockfile, CI, test runner và cấu hình lint đã xác minh. Cố định runtime theo checkout. Áp TypeScript từng phần, tránh trộn đổi format/công cụ với đổi nghiệp vụ. |
| Prisma nếu được duyệt | Đặt tên model và field rõ, dùng mapping để giữ bảng/cột vật lý. Sinh client theo pipeline, chọn trường bằng select, dùng kiểu Decimal cho tiền và dùng transaction client xuyên các repository liên quan. Giữ một migration authority theo ADR-04. Đánh giá schema cách ly trước khi đổi SQL ledger. |
| MySQL | Dùng snake_case và tên thật của schema hiện hữu. Khai báo PK, FK, khóa duy nhất và index theo công việc. Nullable cần ý nghĩa rõ. Với migration đã áp dụng, bổ sung tệp tiến tới. Map tiền qua Decimal và ngày theo chính sách trong tài liệu dữ liệu. |

## Hợp đồng và bảo vệ dữ liệu

- Dùng DTO theo từng hành động. Kiểm tra kiểu, độ dài, enum, miền giá trị và kích thước danh sách. Giữ tên field transport và mapping hiện tại, ví dụ `starts` của ClassSession v1 ánh xạ `starts_at`, không đổi DTO theo tên cột. Xác minh quyền, resource scope và invariants trong service. Chỉ chọn và trả trường được cấp.
- Giữ `/api/v1` cho client hiện có. Dùng v2 theo quyết định tài chính đã duyệt. Kiểm tra danh sách cũ, kiểu dữ liệu, status code và các link UI bị ảnh hưởng.
- Khai báo enum transport trong OpenAPI trước khi sinh kiểu UI. Với thiết kế V2, đối chiếu `PaymentDto.state` với `recorded`, `confirmed` và `voided` trong mô hình Payment. Tình trạng công nợ phát sinh từ phân bổ, độc lập với trạng thái phát hành của Invoice. Với ID audit kiểu BIGINT, serialize thành chuỗi theo quy ước ID của API. [Dữ liệu](03_DATABASE_DESIGN.md) · [API](04_API_SPECIFICATION.md)
- Dùng mã lỗi ổn định. Trả thông báo dễ hiểu, field errors khi phù hợp và request ID theo hợp đồng. Log thời lượng, route mẫu, status và mã lỗi. Bỏ token, cookie, mật khẩu, PII và nội dung request nguyên văn.
- Với conversion, lịch và học phí, giữ giao dịch đầy đủ và hành vi khi retry. Thêm khóa DB hoặc unique constraint cho invariants có thể kiểm tra. Kiểm tra song song ở DB thay vì chỉ dựa vào kiểm tra trước ở UI.

- Dùng server-only cho client nội bộ, secrets và cookie forwarding. Phản hồi riêng tư dùng no-store. Mọi browser write theo Origin/CSRF của A2. Dùng truy vấn tham số hóa và allowlist cho sort/filter. Hiển thị text đầu vào an toàn. [RBAC và bảo mật](07_AUTH_RBAC_SECURITY.md)

**Rà hợp đồng khi chỉ sửa Markdown.** Đối chiếu từng route với controller và DTO đúng version, permission với grant và scope bên service, tên bảng với migration đang dùng. Ghi nhãn riêng cho baseline lịch sử, hiện thực local và phương án cần duyệt. Kiểm đường dẫn tương đối và anchor từ vị trí từng tài liệu. [API](04_API_SPECIFICATION.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)

## Git và review

Giữ một nhánh ngắn cho một thay đổi thống nhất, ví dụ `docs/mvp-traceability` hoặc `fix/attendance-scope`. Đặt commit mô tả kết quả, chẳng hạn `fix(attendance): kiểm tra roster tại ngày buổi học`. Ghi ID PRD nguyên văn nếu đã có, hoặc ghi mã roadmap kèm nhãn tạm trong mô tả PR và nêu migration, rollback, test đã chạy và phép thử còn thiếu. Tách thay đổi hợp đồng khỏi churn định dạng hoặc đổi dependency không liên quan.

| Câu hỏi review | Bằng chứng cần có |
|---|---|
| Tác vụ có đúng luồng thông thường và dữ liệu cũ không? | Caller, route, test kết quả và test tương thích. |
| Policy ở đâu và liệu query có trả quá quyền? | So khớp [ma trận quyền](07_AUTH_RBAC_SECURITY.md) và ca API theo vai trò/hồ sơ. |
| Điều gì xảy ra khi ghi đồng thời hoặc thử lại? | Chứng minh bằng constraint, transaction và ca cạnh tranh phù hợp. |
| Thay đổi có gây lỗi build, schema hoặc release? | Build/CI, hợp đồng, cách backfill/rollback và smoke test. |
| Tài liệu còn nhất quán không? | Cập nhật API, DB, sitemap và traceability theo thay đổi. |

## Definition of Done

Hoàn tất khi yêu cầu và phạm vi đã duyệt có owner, commit hoặc PR, bằng chứng chạy trên đúng baseline, và giữ hành vi của caller còn hỗ trợ. Kiểm tra lỗi, quyền và biên theo [test plan](08_TEST_PLAN.md). Tác vụ có migration đưa ra kiểm tra dữ liệu và cách khôi phục. Tác vụ đổi UI kiểm tra trạng thái tải, lỗi, rỗng, mobile và bàn phím. Ghi kết quả vào [tiến độ](13_IMPLEMENTATION_PROGRESS.md) và cập nhật ADR nếu quyết định thay đổi.

[Kiến trúc](02_SYSTEM_ARCHITECTURE.md) · [API](04_API_SPECIFICATION.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)
