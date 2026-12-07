# Nhật ký quyết định kiến trúc

**A1 · nhật ký đề xuất.** Cả 12 ADR mang trạng thái **PROPOSED**. Mã local đã chọn một số phương án để triển khai B1–B8. Việc sử dụng trong mã chưa xác nhận phê duyệt sản phẩm hoặc phát hành. M0 vẫn chờ baseline Git và PRD gốc. [Kế hoạch](01_PROJECT_PLAN.md) · [Bằng chứng local](13_IMPLEMENTATION_PROGRESS.md#rà-soát-chất-lượng-b8)

## ADR-01 · Repository và công cụ build

Ngày 02/12/2026, người dùng chọn tự viết mã trong workspace. B1 khởi tạo nền tảng mới từ tài liệu, với npm workspace và một lockfile cho `frontend/` và `backend/`. Các ADR còn lại tiếp tục dùng trạng thái ghi ở từng mục.

**Trạng thái:** PROPOSED · Kỹ thuật và chủ dự án xác nhận tại M0–M1.

- **Bối cảnh.** Khảo sát trước báo cáo hai thư mục `frontend/`, `backend/` và một npm lockfile.
- **Phương án.** Giữ repo chung và lockfile. Chuyển sang npm workspaces hoặc pnpm. Tách hai repo.
- **Đề xuất.** Nếu checkout xác nhận cấu trúc đó, giữ repo chung và lockfile để review thay đổi API, dữ liệu và UI trong cùng commit.
- **Hệ quả.** CI phải chỉ rõ entrypoint và build cho hai ứng dụng. Xem lại cách tổ chức package nếu build hoặc dependency thực tế cần thay đổi. [Kiến trúc](02_SYSTEM_ARCHITECTURE.md)

## ADR-02 · Một ứng dụng Next.js

**Trạng thái:** PROPOSED · Kỹ thuật xác nhận trước M2.

- **Bối cảnh.** Báo cáo trước mô tả App Router cho website, staff và teacher. Bản QA song ngữ có hợp đồng API riêng.
- **Phương án.** Dùng một App Router với route groups. Tách website và Hub thành hai ứng dụng.
- **Đề xuất.** Giữ một ứng dụng, tách layout theo đối tượng, dùng cùng origin và kiểm tra hợp đồng trước khi đưa UI QA vào.
- **Hệ quả.** Website và Hub phát hành cùng nhau. Phải tách chính sách cache và quyền, giữ URL hoặc có redirect được kiểm thử. [Sitemap](06_SITEMAP_USER_FLOWS.md)

## ADR-03 · NestJS modular monolith và TypeScript

**Trạng thái:** PROPOSED · Kỹ thuật xác nhận tại M1.

- **Bối cảnh.** Báo cáo trước dẫn một bảng handler lớn và mã JS/JSX.
- **Phương án.** Giữ nguyên handler. Tách dần thành module trong một NestJS. Tách thành nhiều dịch vụ.
- **Đề xuất.** Tách Identity, Admissions, Directory, Academics, Finance và Reports theo nghiệp vụ. Đưa TypeScript vào DTO, service và repository khi thay đổi từng luồng.
- **Hệ quả.** JS và TS cùng tồn tại trong giai đoạn chuyển. Contract test bảo vệ route và hành vi cũ. Các nghiệp vụ liên quan có thể dùng chung transaction. [Kiến trúc](02_SYSTEM_ARCHITECTURE.md)

## ADR-04 · MySQL, mysql2 và Prisma

**Trạng thái:** PROPOSED · Kỹ thuật và người phụ trách đồ án xác nhận tại M0–M1.

- **Bối cảnh.** Báo cáo trước mô tả MySQL 8.4, `mysql2` và SQL migration ledger.
- **Phương án.** Giữ SQL với typed repositories. Thử Prisma Client cho CRUD trên schema cách ly. Chuyển cả data access và migration sang Prisma.
- **Đề xuất.** Giữ `mysql2` và SQL ledger cho P0 nếu baseline khớp. Đánh giá Prisma nếu có yêu cầu của đồ án hoặc lợi ích bảo trì cụ thể.
- **Hệ quả.** Team quản lý SQL và mapping kiểu. Thử nghiệm Prisma cần đối chiếu introspection, generated columns, ràng buộc, Decimal, transaction, khóa và baseline. Nếu đưa vào, chọn một cơ chế làm chủ migration. [Thiết kế dữ liệu](03_DATABASE_DESIGN.md)

## ADR-05 · Phiên và phục hồi tài khoản

**Trạng thái:** PROPOSED · Kỹ thuật và chủ sản phẩm xác nhận tại M1.

- **Bối cảnh.** Báo cáo trước có opaque session trong MySQL và ghi nhận reset là khoảng trống.
- **Phương án.** Giữ phiên server-side. Dùng JWT access/refresh. Tích hợp identity provider.
- **Đề xuất.** Giữ phiên cùng origin nếu checkout xác nhận. Dùng cookie bảo mật, lưu hash, thu hồi ở server, kiểm tra Origin và CSRF cho browser write có phiên, thêm reset hết hạn và dùng một lần.
- **Hệ quả.** Mỗi lần kiểm tra phiên cần đọc trạng thái server. Kiểm thử thu hồi và truyền cookie qua proxy. Reset cần mail adapter và cấu hình nhà cung cấp khi vận hành. [Auth và RBAC](07_AUTH_RBAC_SECURITY.md)

## ADR-06 · Vai trò và phạm vi tài nguyên

**Trạng thái:** PROPOSED · Chủ sản phẩm và người phụ trách phân quyền xác nhận tại M1.

- **Bối cảnh.** Technical Admin quản lý tài khoản. Manager/Founder xử lý nghiệp vụ. Giáo viên cần phạm vi theo lớp, buổi và phân công.
- **Phương án.** Dùng role đơn trên User. Chuẩn hóa Role, Permission, UserRole với một role hiệu lực. Cho phép một tài khoản gộp nhiều role.
- **Đề xuất.** Tách quản trị kỹ thuật và quản lý nghiệp vụ, giữ một role hiệu lực trong P0 và áp resource policy khi đọc hoặc ghi.
- **Hệ quả.** Cần duyệt mapping quyền cũ và quyền đọc từng trường. UI và API cần cùng hiểu phạm vi giáo viên chính và dạy thay. [Ma trận quyền](07_AUTH_RBAC_SECURITY.md)

## ADR-07 · Ghi danh, chuyển lớp và Guardian

**Trạng thái:** PROPOSED · Tuyển sinh và học thuật xác nhận trước M3–M4.

- **Bối cảnh.** Cần giữ lịch sử sau chuyển lớp và hỗ trợ nhiều học viên có chung người giám hộ.
- **Phương án.** Gắn Student trực tiếp vào Class và một Guardian. Tách Enrollment, ClassMembership theo hiệu lực và StudentGuardian nhiều–nhiều.
- **Đề xuất.** Dùng Enrollment cho chương trình, ClassMembership cho lịch sử xếp lớp và StudentGuardian cho quan hệ gia đình.
- **Hệ quả.** Truy vấn thêm join. Giao dịch phải chặn cặp trùng và khoảng hiệu lực bất hợp lệ. Hóa đơn và điểm danh giữ được tham chiếu lịch sử. [Thiết kế dữ liệu](03_DATABASE_DESIGN.md)

## ADR-08 · Thời gian và xung đột lịch

**Trạng thái:** PROPOSED · Học thuật xác nhận trước M3, hoàn tất chính sách trước M5.

- **Bối cảnh.** Trial và ClassSession có thể tranh thời gian cùng giáo viên. Cần giữ định dạng giờ v1 đã xác minh.
- **Phương án.** Lưu giờ địa phương. Lưu thời điểm UTC và diễn giải lịch lặp bằng IANA timezone.
- **Đề xuất.** Lưu UTC và dùng `Asia/Ho_Chi_Minh` cho lịch lặp và ngày nghiệp vụ. Dùng khoảng nửa mở, version và chính sách khóa chung giữa trial và lớp.
- **Hệ quả.** Phải xác định nghĩa dữ liệu giờ cũ trước backfill, rồi thử ranh giới ngày, dạy thay, cập nhật đồng thời và chỉnh riêng một buổi. [Dữ liệu](03_DATABASE_DESIGN.md) · [API](04_API_SPECIFICATION.md)

## ADR-09 · Hóa đơn, thanh toán và tiền tệ

**Trạng thái:** PROPOSED · Tài chính và chủ sản phẩm xác nhận trước M6.

- **Bối cảnh.** Baseline được báo cáo dùng VND số nguyên và Payment gắn Invoice. Phạm vi Decimal, USD và phân bổ chờ PRD và duyệt.
- **Phương án.** Giữ VND và Payment một hóa đơn. Dùng `DECIMAL(18,2)`, xác nhận Payment riêng và PaymentAllocation.
- **Đề xuất.** Nếu nghiệp vụ cần hai tiền tệ hoặc phân bổ, dùng phương án Decimal. Trả chuỗi Decimal qua API, đối soát theo từng currency và ghi nhận riêng khoản xác nhận chưa phân bổ.
- **Hệ quả.** Cần duyệt làm tròn, ngày cắt, hoàn/chỉnh sửa và đối soát dữ liệu cũ. Transaction kiểm tra quyền, giới hạn số dư, currency và idempotency. [Dữ liệu](03_DATABASE_DESIGN.md) · [Kiểm thử](08_TEST_PLAN.md)

## ADR-10 · Tương thích API và chuyển client

**Trạng thái:** PROPOSED · Kỹ thuật và tài chính xác nhận trước M6–M7.

- **Bối cảnh.** Mô hình tài chính mới có thể đổi kiểu tiền và nghĩa KPI.
- **Phương án.** Giữ v1 cho thay đổi tương thích. Đổi v1 tại một thời điểm. Thêm v2 cho hợp đồng thay đổi và chuyển từng consumer.
- **Đề xuất.** Giữ v1 đã xác minh. Nếu duyệt thay đổi phá tương thích, thêm v2 cho Finance và Dashboard/Reports liên quan. Duy trì một đường ghi có thẩm quyền tại từng thời điểm.
- **Hệ quả.** Cần contract test cho hai phiên bản trong thời gian chuyển. Bật USD hoặc phân bổ đa hóa đơn sau khi client và báo cáo phụ thuộc đã chuyển. [Đặc tả API](04_API_SPECIFICATION.md)

## ADR-11 · Kiểm soát phạm vi phát hành

**Trạng thái:** PROPOSED · Kỹ thuật và vận hành xác nhận tại M1, kiểm tra lại ở M8.

- **Bối cảnh.** Báo cáo trước có Growth, Scale, migrations và công việc nền.
- **Phương án.** Loại mã ngoài P0. Giữ nhánh riêng. Dùng cấu hình phạm vi phát hành trong một baseline.
- **Đề xuất.** Giữ mã và schema đã xác minh. Kiểm soát API, UI và worker theo phạm vi P0. Rà P0 có đọc bảng tạo bởi migration của giai đoạn sau hay không.
- **Hệ quả.** Cần test trực tiếp API, UI, worker và readiness. Kế hoạch phát hành phải biết rõ schema tối thiểu. [Triển khai](10_DEPLOYMENT_PLAN.md)

## ADR-12 · Hạ tầng pilot và phát hành

**Trạng thái:** PROPOSED · Chủ dự án và vận hành xác nhận trước M8.

- **Bối cảnh.** Pilot cần staging riêng, môi trường dữ liệu an toàn và khôi phục được. Báo cáo trước ghi nhận khả năng tự chạy migration lúc boot.
- **Phương án.** Tự quản toàn bộ trên một VM. Dùng host ứng dụng và MySQL managed. Tách nhiều dịch vụ triển khai.
- **Đề xuất.** Dùng một host ứng dụng cho Next.js và NestJS cùng MySQL managed qua mạng riêng và TLS, nếu ngân sách phù hợp. Tách staging và production. Chạy DDL qua bước release riêng sau khi xác minh ledger.
- **Hệ quả.** Managed DB tăng chi phí cố định và giảm việc vận hành DB thường ngày. Cần chốt region, ngân sách và người trực vận hành, rồi diễn tập backup, restore và rollback tương thích schema. [Kế hoạch triển khai](10_DEPLOYMENT_PLAN.md)

**Quan hệ giữa ADR và code local.** ADR-04 ghi lựa chọn pilot giữ `mysql2`, ADR-09/10 ghi hợp đồng V2 cần duyệt. SQL có Decimal và phân bổ, Finance/Reports V2 có handler và ca local. Các bằng chứng đó hỗ trợ review ADR và không thay cho quyết định của người duyệt. [SQL Finance](../backend/mysql/007-finance.sql) · [Finance](../backend/src/finance.ts) · [Kết quả B8](08_TEST_PLAN.md#kết-quả-thực-thi-b8)

## Quyết định nghiệp vụ còn mở

| Việc cần chốt | Chủ sở hữu đề xuất | Hạn quyết định |
|---|---|---|
| Checkout, PRD và Brand Strategy đã duyệt, tiêu chí đồ án, ranh giới P0/P1 của cổng gia đình | Chủ dự án, chủ sản phẩm và người phụ trách đồ án | M0 |
| Quyền Founder, Technical Admin, Manager, Academic Lead, Admissions, Finance và Teacher | Chủ sản phẩm và người phụ trách phân quyền | Trước M1 |
| Nội dung song ngữ, consent, retention, xử lý trùng gia đình và điều kiện chuyển đổi | Nội dung, tuyển sinh và người phụ trách dữ liệu | Trước M2–M3 |
| Lịch rảnh, quy tắc trùng lịch, dạy thay, quyền đọc lịch sử và sửa chuyên cần | Phụ trách học thuật | Lịch rảnh trước M4, trùng lịch trước M3, dạy thay và chuyên cần trước M5 |
| Kỳ học phí, tiền tệ, làm tròn, xác nhận, hoàn/chỉnh sửa, phân bổ, đối soát và ngày cắt KPI | Tài chính và chủ sản phẩm | Trước M6–M7 |
| Region, mail provider, ngân sách, mục tiêu khôi phục và chủ sở hữu vận hành | Chủ dự án và vận hành | Mail test ở M1, hạ tầng pilot trước M8 |

Chuyển ADR sang **APPROVED** khi có quyết định từ người có thẩm quyền. Ghi phương án đã duyệt, người duyệt, ngày và liên kết tới bằng chứng. Khi thay đổi lựa chọn đã duyệt, tạo ADR mới và liên kết hai bản để giữ lịch sử. [Kế hoạch](01_PROJECT_PLAN.md) · [Kiến trúc](02_SYSTEM_ARCHITECTURE.md)
