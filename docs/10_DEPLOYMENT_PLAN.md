# Kế hoạch triển khai và vận hành

**Kế hoạch pilot · PROPOSED · 03/12/2026.** Mã và cấu hình local có thể đối chiếu. Staging và production chưa được xác minh. [Tiến độ](13_IMPLEMENTATION_PROGRESS.md) · [ADR-12](12_ARCHITECTURE_DECISIONS.md#adr-12--hạ-tầng-pilot-và-phát-hành)

## Môi trường và topology

| Môi trường | Thành phần và dữ liệu | Chứng minh sẵn sàng |
|---|---|---|
| Local | Đối chiếu baseline được báo cáo gồm Node 24, npm lockfile và MySQL 8.4. Dùng Compose nếu có, Next.js và NestJS qua loopback, schema dev/demo/test riêng. | Cài từ lockfile, build và fixture tái lập từ checkout chính thức. |
| Staging | Hai tiến trình ứng dụng cùng origin HTTPS, API trong mạng nội bộ, schema/tài khoản riêng, secrets riêng và mail giả lập. Dùng dữ liệu giả hoặc bộ đã xử lý được duyệt. | CI, API/browser, test quyền, rehearsal migration, backup/restore và smoke test có bằng chứng. |
| Production | Một host ứng dụng luôn hoạt động cho Next.js và NestJS, reverse proxy HTTPS ở biên và một MySQL managed hỗ trợ TLS, backup, restore. Chọn vùng, SLA và retention sau khi kiểm tra điều kiện dữ liệu và giá. | Chỉ định người vận hành, kiểm tra alert và restore, pilot được chấp nhận. |

Cấu hình chỉ reverse proxy nhận Internet. Next.js phục vụ web và proxy API. NestJS bind loopback hoặc private network, kết nối MySQL bằng tài khoản giới hạn và TLS. Dùng DNS và chứng chỉ có gia hạn tự động. Dùng domain production và hostname staging khác nhau. Chỉ chuyển tiếp cookie và header cần thiết đến API tin cậy. Cùng origin là mặc định. Nếu sau này có client cross-origin đã duyệt, allowlist origin chính xác, cấu hình credential và kiểm thử preflight. [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting)

## Biến môi trường

Bảng ghi biến đang được dùng bởi cấu hình local. Cấu hình secret store, mail và release ở staging/production vẫn chờ quyết định.

| Tên | Thành phần | Dùng ở đâu |
|---|---|---|
| `HOPER_ORIGIN` | NestJS / launch | Origin HTTPS công khai, so khớp chính xác Origin và cờ cookie. |
| `HOPER_API_URL`, `HOPER_API_PORT` | Next proxy và NestJS | API mặc định ở `http://127.0.0.1:4000`. Nest bind loopback. |
| `HOPER_CSRF_SECRET` | NestJS | Khóa HMAC cho CSRF. |
| `HOPER_DATABASE_URL`, `HOPER_MYSQL_CA_FILE` | Runtime và script | DSN và đường dẫn CA của MySQL. |
| `HOPER_TRIAL_DEMO` | Local | Mặc định đóng đăng ký. Chế độ demo chỉ dùng với cấu hình local hợp lệ. |
| `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | Compose local | Mật khẩu để khởi tạo DB local. |
| `HOPER_DEV_PASSWORD` | Seed local | Mật khẩu tài khoản mẫu do người chạy đặt. |
| Mail, release và DSN quản trị staging | Đề xuất | Tên cấu hình và quyền sẽ chốt theo môi trường đã duyệt. |

Lưu giá trị trong secret store hoặc cơ chế phân phối bí mật được duyệt. Không đặt DSN, mật khẩu hay token vào biến public của Next.js, image, file mẫu hoặc log. Dùng tài khoản riêng cho build, app runtime, migration, backups và test. Chỉ các tiến trình cần đọc secret được cấp quyền.

## CI/CD và migrations

1. Cố định Node và npm. CI dự kiến chạy `npm ci`, typecheck, build, unit, integration MySQL và kiểm hợp đồng. Chưa có script lint hoặc bằng chứng CI/staging. Chọn artifact theo commit sau khi có baseline Git.
2. Local chạy [migrate.mjs](../backend/scripts/migrate.mjs) riêng và kiểm checksum migration. API readiness kiểm ledger 001–007. Hiện script migration giới hạn schema MySQL local. Staging/production cần bước DDL với quyền riêng, backup và diễn tập phục hồi.
3. Thử nâng phiên bản trên schema cách ly. Hóa đơn và khoản thu cũ cần so số dòng, trạng thái, tổng theo kỳ và số dư invoice. Giữ tương thích theo mô hình expand–backfill–switch. Khi chuyển quy tắc tài chính, tạm dừng ghi để đối soát rồi chỉ mở đường ghi được chọn.
4. Sau rollout, smoke test public intake trên staging, login, quyền giáo viên và số liệu tài chính trên fixture. Production chỉ dùng phép thử theo phạm vi được duyệt. Nếu sai health hoặc quyền, ngừng chuyển traffic. Quay lại artifact trước khi còn tương thích schema. Nếu đã thay quy tắc ghi tài chính, đóng đường ghi bị ảnh hưởng, bảo toàn giao dịch phát sinh và đối chiếu trước khi mở lại.

[Kiến trúc](02_SYSTEM_ARCHITECTURE.md) · [Migration dữ liệu](03_DATABASE_DESIGN.md) · [Ca kiểm thử](08_TEST_PLAN.md)

**Dừng giữa migration.** Ledger ghi checksum sau khi SQL hoàn tất. Một số DDL MySQL có thể đã commit dù chưa có dòng ledger. Khi gián đoạn, dừng rollout, kiểm schema và ledger trên bản sao, chọn sửa tiếp hoặc restore tới điểm nhất quán, rồi đối soát bằng `REC-01`. Diễn tập kịch bản này trên staging trước lần phát hành có DDL. [Migration runner](../backend/scripts/migrate.mjs) · [Kế hoạch DB](03_DATABASE_DESIGN.md#8-migration-và-seed-an-toàn)

## Backup, giám sát và khôi phục

- **Backup:** Mã hóa bản sao, tách quyền đọc và yêu cầu xác thực cho thao tác restore. Giữ bản khôi phục theo retention đã duyệt. Thực hiện backup hàng ngày và trước khi đổi schema. Với managed DB, bật point-in-time recovery nếu được hỗ trợ và đo lại thời điểm khôi phục được. [RDS backups](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html)
- **Kiểm chứng:** Khôi phục vào schema tách biệt. Kiểm tra phiên bản, FK, hồ sơ, lịch sử điểm danh, số dư invoice, dòng thu theo kỳ/currency và quyền đăng nhập. Ghi version, ngày giờ, kết quả, người xác nhận, thời gian dữ liệu có thể mất (RPO) và thời gian khôi phục (RTO). Mục tiêu đề xuất là RPO 24 giờ và RTO 4 giờ. Khi restore từ bản cũ, xử lý phiên và token khôi phục để tránh mở lại quyền đã thu hồi.
- **Monitoring:** Dùng probe `/api/v1/health/live` và `/api/v1/health/ready` theo đề xuất A2. Liveness theo tiến trình. Readiness kiểm kết nối MySQL và phiên bản schema. Tạo cảnh báo lỗi 5xx, p95 tăng kéo dài, kết nối pool, thời gian chờ lock, đầy đĩa, backup trễ và quá hạn TLS. Gửi cảnh báo cho người phụ trách thật khi vận hành.
- **Logging:** Dùng log JSON có request ID, phiên bản, route mẫu, thời gian, status và mã lỗi. Ẩn payload, cookie, dữ liệu định danh và token reset. Giới hạn quyền xem và retention, giữ audit nghiệp vụ riêng.
- **Sự cố:** Dừng nhận thao tác bị ảnh hưởng khi dữ liệu có nguy cơ sai. Ghi lại release và mốc lỗi, kiểm tra phiên bản và DB. Khi phục hồi, xác minh đã xử lý những giao dịch phát sinh sau điểm khôi phục bằng quy trình đối soát đã duyệt.

### Trình tự phục hồi

1. Cô lập đường ghi bị ảnh hưởng, ghi commit/release, giờ sự cố, request ID và người phụ trách. Giữ log đã lược PII và bản sao trước phục hồi.
2. Vận hành chọn điểm khôi phục và restore vào môi trường riêng. So ledger, FK, số bản ghi, phiên/quyền, công nợ và tổng theo currency. Xử lý giao dịch sau điểm khôi phục và ghi thứ tự phát lại hoặc đối soát nghiệp vụ.
3. Chủ dữ liệu xác nhận kết quả. Mở lại theo từng bước cùng smoke test. Ghi RPO/RTO thực, nguyên nhân và hành động tiếp theo vào biên bản `REC-01`. [Kế hoạch kiểm thử](08_TEST_PLAN.md)

## Kiểm tra trước khi mở pilot

- HTTPS, Origin, cookie, CSRF và quyền trên API có kết quả kiểm thử. CORS theo allowlist chỉ khi có nhu cầu cross-origin được duyệt.
- Secret, MySQL, backend và file backup được phân quyền đúng môi trường.
- Worker và route Growth/Scale đóng theo cấu hình P0, delivery test cô lập.
- Restore và so khớp dữ liệu có bằng chứng. Chủ nghiệp vụ đồng ý xử lý consent, lưu trữ và trách nhiệm sự cố.
- Alert có người nhận, biết cách chuyển ứng dụng về phiên bản trước và phục hồi dữ liệu đúng quy trình.

## Dự toán chi phí

Các dải sau là **giả định lập ngân sách**, chưa đối chiếu giá nhà cung cấp trong A4. Dùng một tháng vận hành, nhu cầu thấp và sức tải một lớp pilot.

| Phương án | Giả định USD/tháng | Đánh đổi |
|---|---:|---|
| Local hoặc demo theo nhu cầu | 0–15 | Dữ liệu giả, chạy khi cần. Hợp cho nghiệm thu nội bộ và demo. |
| Một VM cho app và MySQL, backup tách ngoài host | 25–50 | Ít hạ tầng. Team tự vá DB, giám sát tài nguyên, chạy backup và diễn tập restore. Sự cố host ảnh hưởng cả app và DB. |
| VM ứng dụng + MySQL managed qua mạng riêng | 40–90 | Chi phí vận hành cao hơn. Kiểm tra hỗ trợ chính xác MySQL 8.4, TLS, mã hóa, snapshot và điểm khôi phục theo cấu hình. |

Ước lượng chưa tính thuế, domain, email, dung lượng và dữ liệu truyền vượt gói, staging luôn bật hoặc công vận hành. Trước M8, xác nhận region, phương án, giá thực, ngân sách và người vận hành. Dùng tiêu chí backup/restore và kết quả tải để chọn cấu hình. [ADR](12_ARCHITECTURE_DECISIONS.md)
