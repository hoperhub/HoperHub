# Tiến độ thực tế Hoper Hub

**Đối chiếu bộ 14 tài liệu · 03/12/2026.** Root hiện có mã và SQL B1–B8. `git status` chưa xác định được trạng thái vì thiếu metadata Git. Chưa tìm thấy PRD gốc hoặc Brand Strategy đã duyệt. Rà docs đối chiếu contract với mã/DDL, giữ M0 `BLOCKED`, M1–M8 `PARTIAL` cho phát hành và giữ nguyên lịch sử test đã ghi. [Chỉ mục](00_DOCS_INDEX.md) · [Bảng mốc](#mốc-triển-khai) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)

## Seed demo đầy đủ

**03/12/2026 · Đã xác minh trên `hoper_dev` local.** Lệnh `npm run db:seed:full-demo` bổ sung 30 học viên, 8 giáo viên, 10 lớp, 20 lead, 38 buổi học và 12 hóa đơn. Lần chạy thứ hai không thêm bản ghi. Bộ kiểm thử backend đạt 10/10, gồm kiểm tra chạy lại giữ nguyên bản ghi đã chỉnh sửa. API dashboard trên MySQL trả 20 lead, 3 chuyển đổi, 35 học viên đang học và số thực thu/công nợ riêng cho USD và VND. Schema 001–007 giữ nguyên. [Cách chạy, độ phủ và giới hạn](15_DATABASE_SEEDING.md)

## Rà soát chất lượng B8

**03/12/2026 · Local PASSED sau sửa; Definition of Done chưa đạt.** Rà lại mã, lệnh và kế hoạch ở root hiện tại; không tìm thấy PRD gốc hoặc Git baseline để đối chiếu/duyệt diff.

| Trạng thái | Bằng chứng mới |
|---|---|
| PASSED | Build và typecheck hai workspace, unit 9/9. Smoke B1–B7 qua Next/Nest/MySQL 8.4.13 TLS; Reports OpenAPI xuất đủ tám query parameter. `E2E-01` chạy lại API-only và trình duyệt + API sau sửa (browser reference `TR-ef7c2d04-0b17-4cef-a486-e90b1c2e9113`). Đối chiếu 1.200.000 VND hóa đơn, 400.000 thực thu, 800.000 công nợ; điểm danh/ghi chú còn sau reload. |
| PASSED | Form VI và Finance không tràn ngang tại viewport 320/390/768/1440, Enter và focus lỗi hoạt động. Reports hiển thị lỗi khi API thật trả 400 cho ngày lọc thiếu cặp và trạng thái rỗng khi chọn USD chưa có dữ liệu. |
| PASSED có giới hạn | Migration 001–007 trên DB mới và chạy lại sau khi có dữ liệu không áp lại. Không có DDL mới hoặc lệnh xóa hàng/bảng trong các migration hiện tại; migration 004 mở nullable và thêm cột. DDL và ghi ledger không nguyên tử: chưa diễn tập ngắt ở giữa. Quét 93 tệp nguồn/cấu hình/tài liệu không có kết quả theo các mẫu secret đã kiểm; chưa quét lịch sử Git vì không có repo. |
| FAILED → PASSED | Lần E2E đầu có lúc công nợ chưa giảm khi đọc báo cáo cùng mili giây với phân bổ. Sửa cận truy vấn để tính cả mili giây hiện tại, vẫn loại đúng nửa đêm sau kỳ đóng; unit và journey chạy lại đạt. Journey từ chối reference không tồn tại trước khi tạo tài khoản và dùng tài khoản Finance mới để kiểm API và kết nối SQL đang dùng cùng fixture. |
| FAILED / NOT_RUN | Lệnh lint thoát 1 do không có script; không chạy bộ lint. Chưa chạy lại restore trong lượt rà soát này (bằng chứng local B8 bên dưới giữ nguyên). Chưa xác minh PRD, Git diff/lịch sử, CI/staging, legacy V1, tải, accessibility đầy đủ hoặc khôi phục production. |

Không đổi schema, không triển khai mốc kế tiếp. [Đối chiếu yêu cầu](11_REQUIREMENTS_TRACEABILITY.md#đối-chiếu-sau-rà-soát-b8)

## B8 · Tích hợp và chất lượng

**03/12/2026. Demo local đạt; production chưa sẵn sàng.** Luồng dùng cùng dữ liệu từ form Trial qua CRM, People, Enrollment, lịch/điểm danh, Invoice, Payment đến Dashboard. [Nhật ký xác minh theo ca](08_TEST_PLAN.md#kết-quả-thực-thi-b8) · [Cách tái lập](../README.md#demo-liên-thông-b8).

- Sửa login fallback POST để dữ liệu đăng nhập không nằm trong URL trước hydration; kiểm trên HTML trả về. Sửa thông báo điểm danh và ghi chú tồn tại qua refresh dữ liệu; xác minh trình duyệt sau sửa. Bổ sung tham số query Dashboard/Reports trong OpenAPI.
- Build, typecheck, unit 9/9, smoke B1–B7 và hành trình B8 đạt local. Đối soát restore ở schema mới khớp 36 bảng, 58 FK, thực thu và chuyên cần. Không thay schema, không deploy/push và không dùng dữ liệu thật.
- Điều kiện chặn phát hành: nguồn PRD/brand/consent chưa có, intake còn demo-only, chưa có invite/reset; chưa chạy legacy, CI/staging, kiểm tải, kiểm accessibility hoàn chỉnh hoặc backup mã hóa/restore production. Cần xác minh quy tắc vận hành và tiền/kỳ với người phụ trách trước khi dùng dữ liệu thật. [Truy vết](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b8-cho-m8)

## B7 · Dashboard và báo cáo

**03/12/2026. M7 kiểm đạt local.** Root chưa có PRD gốc; phạm vi được đối chiếu theo chỉ dẫn B7 và tài liệu thiết kế hiện có.

| Phạm vi | Bằng chứng |
|---|---|
| CRM | Lead mới, funnel theo trạng thái, follow-up, lịch thử, tỷ lệ tham dự và chuyển đổi có Enrollment hợp lệ. Ca kiểm xác minh chỉ Lead được phân công xuất hiện trong tổng của Tuyển sinh. |
| Học vụ | Đếm lớp hoạt động, Student duy nhất theo Enrollment hiệu lực, biểu đồ theo ngày và hàng chờ lịch. Ca kiểm bao gồm chuyển lớp, hai Enrollment của một Student và Teacher không xem được buổi của người khác. |
| Tài chính | Tách VND/USD; khoản ghi nhận chưa xác nhận không tăng thực thu. Xác nhận tăng thực thu nhưng không giảm công nợ; phân bổ giảm công nợ. Khoản xác nhận/phân bổ sau cutoff không đổi số dư trước cutoff. Hóa đơn quá hạn mở được tới bản ghi theo quyền. |
| Hợp đồng và quyền | [Định nghĩa KPI](04_API_SPECIFICATION.md#định-nghĩa-kpi-áp-dụng-ở-b7), [unit B7](../backend/test/reporting-rules.test.mjs), [smoke B7](../backend/test/reporting-smoke.mjs). Kiểm 401 khi không có phiên và 403 cho section tài chính ngoài quyền, trên sáu vai trò. |
| Build và UI | `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd test` (9/9) đạt. Qua trình duyệt, Manager xem đủ ba nhóm; Finance chỉ thấy nhóm Tài chính. Ở viewport 390 px, lọc VND loại USD khỏi kết quả, không tràn ngang và liên kết quá hạn mở đúng trang hóa đơn. |
| Môi trường và hồi quy | Smoke B7 (qua Next proxy) và hồi quy B1–B6 đạt trên hai bộ dữ liệu giả tách biệt, dùng MySQL 8.4.13 local có TLS. Migration 001–007 chạy và kiểm checksum khi chạy lại. B7 không đổi schema; không dùng dữ liệu thật. |

Chưa kiểm tải production hoặc đối chiếu client báo cáo legacy ngoài root. Báo cáo không dựng lại trạng thái CRM/lớp ở quá khứ, không gán thực thu theo Program, không khóa kỳ kế toán. Không triển khai M8. [Truy vết B7](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b7-cho-m7)

## B6 · Học phí và khoản thu thủ công

**03/12/2026. M6 kiểm đạt local.** Không tìm thấy PRD gốc, bản duyệt chính sách tài chính hoặc handler/schema hóa đơn và khoản thu cũ trong root. Triển khai API V2 cho nền tảng hiện có; chưa xác nhận tương thích với bản legacy bên ngoài workspace.

| Phạm vi | Bằng chứng |
|---|---|
| Bảng phí và hóa đơn | Bảng phí theo Program, currency và khoảng ngày hiệu lực; chọn theo ngày đầu kỳ. Hóa đơn có một dòng học phí snapshot và dòng giảm giá nếu Manager duyệt. Kiểm từ chối kỳ trùng và sửa giảm giá sau phát hành. |
| Khoản thu và công nợ | Tách ghi nhận, xác nhận, phân bổ. Khoản chưa xác nhận có thực thu = 0; xác nhận không làm giảm công nợ. Kiểm thanh toán một phần, nhiều khoản, lô nhiều hóa đơn, đủ tiền và quá hạn theo ngày Việt Nam. |
| Toàn vẹn | MySQL DECIMAL và số nguyên chính xác trong API. Kiểm USD/VND, replay cùng key, xung đột payload, mã chuyển khoản trùng, rollback lô lệch currency và hai khoản tranh cùng công nợ chỉ một thành công. Kiểm dữ liệu phân bổ và audit trong DB. |
| Quyền và UI | Manager và Finance thao tác trong module; chỉ Manager duyệt giảm giá. Kiểm 401/403 trên API. Trình duyệt 390 px ghi và xác nhận khoản USD giả; không tràn ngang. |
| Lệnh | `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd test` (7/7) đạt. Chạy migration hai lần, smoke B1–B6 qua proxy trên MySQL 8.4.13 local có TLS. Migration 007 giữ nguyên Enrollment có trước, không seed mức học phí. |

Không chạm dữ liệu thật, không có kết nối ngân hàng/gateway, xóa giao dịch xác nhận, hoàn/đảo bút toán, kế toán hoặc báo cáo M7. `PAY-04` không kiểm được vì chưa có nguồn legacy. [Truy vết B6](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b6-cho-m6)

## B5 · Lớp học, lịch và điểm danh

**03/12/2026. M5 kiểm đạt local.** Root có mã B1–B5 nhưng chưa có PRD gốc; chưa thể ký nghiệm thu phát hành theo PRD.

| Phạm vi | Bằng chứng |
|---|---|
| Danh mục, lớp và ghi danh | Tạo Program, Level, lớp nhóm/1:1, phân công theo ngày hiệu lực; hai yêu cầu tranh ghế cuối chỉ một thành công. Chuyển lớp giữ khoảng cũ và roster theo ngày buổi. Lưu trữ Student không làm mất ghi danh hoặc điểm danh lịch sử. |
| CRM | Lead đã học thử có thể tạo/liên kết People và ghi danh vào lớp đúng Program trong cùng transaction, hoặc dùng lại hồ sơ B4 đã liên kết. Lớp đầy rollback và không đổi Lead; retry đồng thời trả cùng Enrollment; chỉ đổi `ENROLLED` sau khi đã ghi danh và xếp lớp. |
| Lịch | Mặc định 3 × 60 phút/tuần, có tùy chỉnh. Kiểm sinh sáu buổi trong hai tuần, UTC, kiểm trùng hai chiều giữa TrialBooking và ClassSession, lịch rảnh, dạy thay, hủy và học bù. Buổi hoàn tất không thể hủy hoặc đổi lịch. |
| Trình duyệt và quyền | Kiểm phạm vi lớp và từng buổi, dạy thay không mở quyền cả lớp; chặn học viên ngoài roster, trùng ID, version cũ. Kiểm audit điểm danh và ghi chú. Browser 390 px: Teacher lưu LATE trong buổi được giao, không tràn ngang; Manager tạo lớp và ghi danh từ Lead đã liên kết ở B4, mở đúng lịch sử xếp lớp. |
| Migration và test | Build, typecheck, 5/5 unit test; smoke B1–B5 chạy qua Next proxy và MySQL 8.4.13 cách ly với TLS. Migration 006 chạy lại không đổi bản ghi liên kết People từ B4; không sửa dữ liệu thật. |

Điểm danh và ghi chú sửa được từ giờ bắt đầu đến hết 7 ngày sau buổi; hoàn tất khóa thay đổi lịch. Với giáo viên chưa cấu hình cửa sổ rảnh, lịch lớp vẫn kiểm xung đột. Ca pilot chưa kiểm tải nhiều người dùng; không triển khai học phí hoặc báo cáo. [Truy vết B5](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b5-cho-m5)

## B4 · Danh bạ và liên kết hồ sơ

**03/12/2026. M4 kiểm đạt local cho phạm vi B4.** Không có PRD gốc hoặc bản duyệt của thiết kế trong root, nên chưa xác nhận ID PRD hay ký nghiệm thu phát hành.

| Phạm vi | Bằng chứng |
|---|---|
| Student/Guardian | Danh sách, tìm kiếm, phân trang, hồ sơ, trình độ, liên hệ và lưu trữ mềm. Kiểm quan hệ nhiều-nhiều, chặn trùng cặp và nhiều liên hệ chính, xác minh, kết thúc và nối lại không mất lịch sử. |
| Quyền và riêng tư | Kiểm 401/403 và 404 chéo hồ sơ; Admissions chỉ có dữ liệu thuộc người phụ trách, cả hai đầu quan hệ đều lọc. Chặn Admissions sửa contact dùng chung ngoài phạm vi. Academic không nhận ngày sinh/liên hệ; Teacher chỉ đọc hồ sơ cá nhân. Không có portal P1. |
| Teacher | Kiểm CRUD, kỹ năng, tài khoản chỉ gắn một lần, lưu trữ bị chặn khi có lịch thử đang đặt, lịch rảnh chồng bị từ chối. Khoảng trước ngày hiệu lực còn đọc được sau thay lịch. B3 giữ account ID trên TrialBooking; B5 có thể dùng ID Teacher ổn định cho phân công lớp. |
| CRM | Cùng Lead chuyển đồng thời chỉ tạo một cặp và trả cùng kết quả. ID ngoài scope bị từ chối, thao tác lỗi sau khi tạo Student rollback; hồ sơ và quan hệ dùng lại không bị ghi đè. Lead vẫn `TRIAL_ATTENDED`; không tạo Enrollment hay đặt `ENROLLED`. Lưu trữ Student không làm mất tham chiếu Lead/quan hệ. |
| Kiểm thử | Build, typecheck, 3/3 unit; smoke B1–B4 qua proxy trên MySQL 8.4.13 local có TLS và fixture giả. Migration chạy lại; dữ liệu lịch thử B3 giữ nguyên và hồ sơ Teacher cũ được backfill từ tài khoản. Không có Enrollment/Class trong baseline để kiểm migration trên ghi danh thực; B5 cần kiểm FK và lịch sử khi thêm Enrollment. |
| Trình duyệt | Viewport 390 px: tạo Student có Level, kiểm không tràn ngang, tìm và gắn Guardian chính. Từ Lead đã học thử, tạo/liên kết hồ sơ và xác nhận hiển thị chờ B5, không báo ghi danh. |

[Truy vết B4](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b4-cho-m4) · [Hợp đồng API](04_API_SPECIFICATION.md#4-học-viên-và-phụ-huynh)

## B3 · CRM và tuyển sinh

**03/12/2026. M3 kiểm đạt local cho phạm vi B3.** Chưa có PRD gốc để đối chiếu ID hoặc ký nghiệm thu phát hành. Chỉ dùng fixture giả, không thay đổi DB dùng chung.

| Phạm vi | Kết quả |
|---|---|
| Lead | `CRM-01`: tạo Lead qua endpoint M2, tìm lại bằng reference và nguồn WEBSITE trong CRM; tạo/sửa Lead nội bộ, phân công, ghi tư vấn, follow-up, đóng và truy lại lịch sử. Kiểm phân trang và total theo scope, 401/403, 404 chéo hồ sơ, CSRF và từ chối chuyển thẳng sang ENROLLED. |
| Lịch thử | `TRIAL-01`: hai actor đặt cùng giờ cho một Teacher, chỉ một thành công, bên kia nhận 409. Kiểm lịch liền kề, replay idempotent, sai version, đổi lịch, kết quả/feedback, vắng, đặt lại và hủy. Teacher ngoài phạm vi bị từ chối và Teacher được giao chỉ nhận projection lịch. |
| Chờ chuyển đổi | `CONVERT-02`: UI nêu lý do chờ; API trả 409 và dữ liệu/lịch sử không đổi. Không có bảng Student, Guardian, Enrollment hoặc Class. |
| Build và migration | `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd test` (3/3) đạt. Chạy `scripts/migrate.mjs` hai lần, seed và smoke B1, B2, B3 trên MySQL 8.4.13 cách ly có TLS. Bản ghi M2 có trước migration giữ nguyên ID, key, fingerprint, consent và trạng thái. |
| Trình duyệt | Viewport 390 px: đăng nhập Manager, lọc và mở Lead website, xem lịch đúng Lead, ghi tư vấn và thấy lịch sử; Lead đã học thử hiển thị chờ, không có nút ghi danh. |

Giáo viên B3 là tài khoản Teacher active; B4 bổ sung hồ sơ Teacher và B5 đối chiếu xung đột với ClassSession. Không mở intake production. [Truy vết B3](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b3-cho-m3)

## B2 · Website công khai và đăng ký học thử

**03/12/2026. M2 kiểm chứng local; nghiệm thu phát hành còn mở.** Không tìm thấy PRD gốc hoặc Brand Strategy đã duyệt trong root. Dùng bố cục vi/en và token đề xuất; chưa công bố học phí, số liệu, đánh giá, hồ sơ giáo viên hay thông tin liên hệ chưa được xác nhận.

| Phạm vi | Bằng chứng |
|---|---|
| Website | HTTP smoke xác nhận 20 trang vi/en (gồm Privacy), 404 cho locale/slug không hợp lệ. Trình duyệt kiểm form ở viewport 390 CSS px: không tràn ngang, Enter gửi, lỗi được focus và liên kết với trường. |
| Intake và replay | NestJS kiểm DTO, Origin, consent, chương trình đang công bố và giới hạn tần suất. Hai request đồng thời cùng key trả 201 cùng reference; payload khác với cùng key trả 409; hai học viên dùng chung contact với key khác tạo hai Lead. Kiểm 429 và Retry-After. Trình duyệt thử lại sau phản hồi thất bại: receipt chỉ hiện mã, truy vấn xác nhận đúng một Lead cho fixture đó. |
| MySQL và hợp đồng | Migration/seed chạy lại trên MySQL 8.4.13 cách ly. Lead lưu `WEBSITE` / `NEW`, Program, version và thời điểm consent, chưa có owner. Kiểm hai operation trong Swagger. B1 smoke vẫn qua. |
| Chưa phát hành | Intake mặc định đóng; chỉ bật demo local với catalog và consent giả lập. Cần PRD/brand, catalog, hồ sơ và nội dung consent/contact được duyệt trước khi dùng dữ liệu thật. Hạn mức demo tính theo peer; khách sau một proxy chia sẻ bucket. Không có CRM, pipeline hoặc lịch thử thực tế. |

**B1 · 03/12/2026. M1 PARTIAL theo kế hoạch đầy đủ; các tiêu chí chạy local trong yêu cầu B1 đã kiểm đạt.** Root có mã TypeScript nhưng không có metadata Git hay PRD gốc; chưa thể ký nghiệm thu theo PRD. Không triển khai M2 hoặc các module nghiệp vụ. [Chỉ mục](00_DOCS_INDEX.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)

## Bằng chứng nền tảng mới

| Phạm vi | Mã và xác minh |
|---|---|
| Build và test | Node 26.4.0, npm 11.17.0. `npm.cmd run build`, `npm.cmd run typecheck` và `npm.cmd test` đều đạt; 3/3 unit test. `node --check backend/test/http-smoke.mjs` đạt. |
| Khởi động, xác thực và UI | Chạy NestJS từ `dist/main.js`, Next.js bằng `next start` trên loopback và chạy `node test/http-smoke.mjs` từ backend với lifecycle smoke đã bật. Trang Public và HTML cho Admin, quản lý và Teacher đều đạt. DTO sai trả 400; thiếu phiên hoặc phiên thu hồi trả 401; Origin, CSRF hoặc quyền sai trả 403. |
| Quản trị danh tính | `PATCH /users/{id}` kiểm role và state; chặn khóa Admin hoạt động cuối với 409. Khóa Teacher chặn cả phiên cũ và đăng nhập mới. Thay đổi và thu hồi phiên ghi cùng audit trong transaction. `GET /audit` chỉ dành cho Admin, trả tối đa 50 sự kiện thay đổi. Smoke đối chiếu request ID với audit và ghi nhận 0 phiên fixture chưa bị thu hồi sau khi kết thúc. OpenAPI có cả hai operation. |
| MySQL | Khởi tạo MySQL 8.4.13 trên thư mục dữ liệu mới và cổng loopback 43871; xác minh đúng datadir và schema `hoper_test` rỗng trước khi tạo bảng. Kết nối TLS với CA riêng. Chạy SQL nền và seed, chạy `scripts/migrate.mjs` hai lần và `scripts/seed.mjs` lần nữa: ledger 2 dòng, cả 3 tài khoản mẫu giữ nguyên ID, email, hash, role và trạng thái trước smoke. Không reset hay chạm DB sẵn có hoặc production. |
| Còn mở | PRD và Git gốc, luồng mời/reset mật khẩu qua email, UI quản trị tài khoản, lọc/phân trang audit, nghiệm thu accessibility bằng trình duyệt và triển khai ngoài local. `AUTH-02` chưa chạy. |

Các mục B1–B4 bên dưới lưu kết quả kiểm tra trước khi nền tảng mới được tạo. [Hướng dẫn chạy](../README.md)

## Kiểm tra B4

Kiểm kê lịch sử trước khi triển khai B4; xem kết quả mới ở đầu tệp.

`Get-Location` xác nhận `C:\KLTN\hoperHub`. Kiểm kê đệ quy, gồm cả tệp ẩn, chỉ thấy 14 tệp Markdown trong `docs/`. `git rev-parse --show-toplevel` báo không phải Git repository. Không có PRD, mã frontend/backend, package scripts, schema, migrations, cấu hình DB test hoặc mã từ M1–M3 để đối chiếu. Đã rà các thiết kế [DB](03_DATABASE_DESIGN.md), [API](04_API_SPECIFICATION.md), [RBAC](07_AUTH_RBAC_SECURITY.md) và [UI](05_UI_UX_DESIGN.md) hiện có; các bản này đều ghi **PROPOSED**.

| Tiêu chí B4 | Trạng thái | Cần xác minh trên checkout |
|---|---|---|
| Student: danh sách, chi tiết, tạo, sửa, trạng thái, level và tìm kiếm | NOT_RUN | Dùng ID Student ổn định; đổi level hoặc archive không sửa hoặc xóa Enrollment lịch sử. Đối chiếu nguồn Level với schema hiện có. |
| Guardian: danh sách, chi tiết, tạo, sửa, liên hệ và quan hệ | NOT_RUN | Kiểm nhiều-nhiều, không trùng cặp active, thay primary contact nhất quán và lưu trạng thái xác minh/lịch sử quan hệ. Contact dùng chung không xác định duy nhất một Guardian. |
| Teacher: danh sách, chi tiết, tạo, sửa, liên kết tài khoản, trạng thái, kỹ năng và lịch rảnh | NOT_RUN | Kiểm liên kết tài khoản phù hợp, lịch rảnh không chồng và giữ lịch cũ; giữ ID hồ sơ để M5 tham chiếu khi phân công. |
| CRM: tạo hoặc liên kết Student/Guardian | NOT_RUN | Kiểm scope của Lead và cả hai hồ sơ. Cùng Lead chỉ tạo một kết quả hồ sơ kể cả retry hoặc yêu cầu đồng thời; lỗi giữa chừng rollback; không ghi đè dữ liệu hồ sơ có sẵn. Không tạo Enrollment hoặc báo `ENROLLED` ở B4. |
| UI, quyền cấp bản ghi và riêng tư | NOT_RUN | Kiểm bảng/form responsive, validation, loading/error/empty; kiểm list, search, total, detail và thao tác ghi cùng scope, kể cả quan hệ và contact. Không thêm portal Student/Parent. |
| Build và kiểm thử | NOT_RUN | Không có manifest, scripts hoặc test runner của ứng dụng. Dùng fixture tổng hợp cho `PEOPLE-01`, `TEACH-01`, phạm vi People của `RBAC-01` và kiểm thử giao dịch CRM phần hồ sơ B4. |

Hợp đồng đích `POST /leads/{id}/convert` trả `EnrollmentDto` khi Enrollment thật được tạo ở M5. Cần đối chiếu handler M3 và hợp đồng đã duyệt trước khi xác định cách lưu và trả kết quả phần hồ sơ ở B4. M5 và P1 không nằm trong lần thực hiện này. [Truy vết B4](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b4-cho-m4)

## Kiểm tra B3

Kiểm kê lịch sử trước khi mã B3 được triển khai; xem kết quả mới ở đầu tệp.

`Get-Location` xác nhận `C:\KLTN\hoperHub`. `Get-ChildItem -Force` và `rg --files --hidden --no-ignore` chỉ thấy `docs/` với 14 tệp Markdown. `git rev-parse --show-toplevel` và `git status --short --branch` đều báo thư mục không phải Git repository. Tìm đệ quy trong `docs/` có 0 tệp `Hoper_English_PRD_v1.0.*`. Không thấy package manifest, mã web/API, schema, migrations hay luồng M2 tạo Lead để kiểm. Áp dụng lựa chọn B1 là dùng checkout và PRD chính thức.

| Tiêu chí nghiệm thu | Trạng thái | Cần kiểm trên checkout |
|---|---|---|
| Lead từ website xuất hiện trong CRM | NOT_RUN | Gửi form M2 với fixture, theo dõi cùng mã tiếp nhận đến một Lead trong MySQL test và hàng đợi đúng phạm vi quyền. Kiểm dữ liệu nguồn, tìm kiếm, bộ lọc và tổng sau phân quyền. |
| Quản lý Lead và pipeline | NOT_RUN | Manager có thể tạo, đọc, sửa, phân công, ghi tư vấn và lịch hẹn tiếp theo. Kiểm chuyển trạng thái hợp lệ, từ chối chuyển sai và ghi lịch sử actor, thời điểm, trước/sau. |
| Quản lý và kết quả lịch thử | NOT_RUN | Kiểm đặt/đổi lịch, giáo viên được giao, cạnh tranh cùng giờ, kết quả tham dự/vắng và phản hồi. Quyền, kết quả lịch thử và lịch sử Lead nhất quán khi thao tác thành công hoặc rollback. |
| Chuyển đổi theo giai đoạn | NOT_RUN | B3 chỉ xác minh phần hợp đồng và luồng chờ có thể hỗ trợ trên nguồn chính thức. Tích hợp Student/Guardian và Enrollment/Class sau các phần tương ứng của B4/B5. |
| Build, kiểm thử phân quyền và lịch sử | NOT_RUN | Chạy scripts của checkout, `CRM-01`, `TRIAL-01`, `CONVERT-02` và phạm vi CRM trong `RBAC-01`. `SCHED-01` cần ClassSession và `CONVERT-01` cần Enrollment thật ở B5. |

### Điểm đối chiếu CRM và chuyển đổi

- B3 yêu cầu `NEW`, `CONTACTED`, `TRIAL_SCHEDULED`, `TRIAL_ATTENDED`, `ENROLLED`, `LOST`, `NO_SHOW`. Đã bổ sung ma trận chuyển trạng thái **đề xuất**. Cách ánh xạ giá trị cũ vẫn cần đối chiếu enum trong schema, consumer M2 và lịch sử. [Ma trận B3](04_API_SPECIFICATION.md#hợp-đồng-bổ-sung-b3-và-điều-kiện-chuyển-đổi) · [Thiết kế dữ liệu](03_DATABASE_DESIGN.md)
- API đề xuất có đọc danh sách/chi tiết và `PATCH /leads/{id}` cho phân công, ghi chú và đóng. Hợp đồng tạo Lead nội bộ, sửa trường hồ sơ, lịch follow-up, phân biệt kết quả thử với phản hồi cần đối chiếu với nguồn. Dùng RBAC backend cho action và scope. Ghi thay đổi nhiều bản ghi cùng lịch sử trong transaction. [API](04_API_SPECIFICATION.md) · [RBAC](07_AUTH_RBAC_SECURITY.md)
- `POST /leads/{id}/convert` trong thiết kế đích trả `201 EnrollmentDto`. Giới hạn B3 là hợp đồng và luồng chờ trong phạm vi dữ liệu có thật. Chỉ ghi `ENROLLED` và trả kết quả chuyển đổi hoàn tất khi các domain phụ thuộc đã tích hợp và giao dịch đã commit. [API đích](04_API_SPECIFICATION.md) · [Truy vết B3](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b3-cho-m3)

## Kiểm tra B2

Kiểm kê lịch sử trước khi mã B2 được triển khai; xem kết quả mới ở đầu tệp.

`Get-Location` xác nhận `C:\KLTN\hoperHub`. `Get-ChildItem -Force` và `rg --files --hidden --no-ignore` chỉ thấy `docs/` với 14 tệp Markdown. `git rev-parse --show-toplevel` và `git status --short --branch` đều báo thư mục không phải Git repository. Tìm đệ quy trong `docs/` có 0 tệp `Hoper_English_PRD_v1.0.*`. Inventory chưa có Brand Strategy đã duyệt, mã B1/M2, package manifest, schema hay cấu hình DB test. Áp dụng lựa chọn B1 là dùng checkout chính thức.

| Tiêu chí nghiệm thu | Trạng thái | Điều kiện cần kiểm trên checkout |
|---|---|---|
| Trang công khai, điều hướng và mobile | NOT_RUN | Xác nhận route, nội dung thương hiệu, catalog chương trình và hồ sơ giáo viên được phép hiển thị. Kiểm các trang, liên kết và form trên mobile, bàn phím và hai locale theo phạm vi duyệt. |
| Đăng ký hợp lệ tạo một Lead thật | NOT_RUN | Chạy web, API và MySQL test tách biệt. Gửi form có consent hợp lệ, xác nhận HTTP 201 có `reference`, đối chiếu đúng một hàng Lead cùng nguồn website, trạng thái mới và thời điểm consent. Không dùng dữ liệu thật của học viên. |
| DTO, lỗi, giới hạn tần suất và replay | NOT_RUN | Sai dữ liệu hoặc consent không tạo Lead. Cùng key/payload trả cùng mã tiếp nhận, kể cả khi gửi đồng thời. Cùng key khác payload trả 409. Kiểm 429 và thử lại theo chính sách giới hạn tần suất. |
| Build và test liên quan | NOT_RUN | Thi hành script của checkout và các ca `INTAKE-01`, `INTAKE-02`, `INTAKE-03`, cùng phần public trong `A11Y-01` và `REG-01`. |

### Điểm đối chiếu hợp đồng intake

- B2 yêu cầu nguồn `WEBSITE` và trạng thái `NEW` theo nghĩa nghiệp vụ. DTO đề xuất hiện cho phép `source?` và mô hình dữ liệu ghi `new` chữ thường. Đối chiếu schema và consumer chính thức để xác nhận giá trị lưu thực tế, để server đặt nguồn và trạng thái, rồi kiểm rằng dữ liệu gửi từ form không ghi đè chúng. [API đề xuất](04_API_SPECIFICATION.md) · [Mô hình dữ liệu](03_DATABASE_DESIGN.md)
- Với trẻ em, ưu tiên tên và kênh liên hệ của phụ huynh/người giám hộ. Chốt cách gắn nhãn form và phiên bản consent được duyệt trước khi thu dữ liệu. Dùng số trường tối thiểu cho yêu cầu học thử. Giữ nội dung phản hồi công khai ở mã tiếp nhận. [UI/UX](05_UI_UX_DESIGN.md) · [Bảo mật](07_AUTH_RBAC_SECURITY.md)
- M2 giới hạn ở website công khai và intake. Xác minh Lead và idempotency bằng dữ liệu test. Phần hàng đợi và thao tác của nhân viên thuộc M3. [Kế hoạch](01_PROJECT_PLAN.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md#bằng-chứng-b2-cho-m2)

## Kiểm tra B1

| Hạng mục | Lệnh và kết quả |
|---|---|
| Root và checkout | `Get-Location` xác nhận `C:\KLTN\hoperHub`. `rg --files --hidden --no-ignore` liệt kê 14 tệp Markdown. `git rev-parse --show-toplevel` và `git status --short --branch` báo root không phải Git repository. `Test-Path` xác nhận thiếu frontend, backend, package manifests, lockfile và cấu hình DB tại root. |
| PRD | `Get-ChildItem -Force -Recurse -File -Filter 'Hoper_English_PRD_v1.0.*'` trả 0 tệp. Không có ID PRD để xác nhận. |
| Công cụ cục bộ | `node --version` trả `v26.4.0`. `npm.cmd --version` trả `11.17.0`. Chưa đối chiếu phiên bản yêu cầu do thiếu manifest và CI. |
| MySQL | `Get-Command` không tìm thấy `mysql` hoặc `mysqld` trên PATH. `docker version --format '{{.Server.Version}}'` không kết nối được Docker Desktop Linux engine. `Get-Service` bị từ chối truy cập Service Control Manager. Chưa xác định được MySQL local hoặc đích DB test được phép dùng. |
| Nghiệm thu M1 | `NOT_RUN` cho build, typecheck, khởi động web/API, kết nối DB, migration, seed, login/logout, RBAC, layout theo role và test. Chưa có mã ứng dụng để chạy. |

### Điều kiện để kiểm chứng M1

Chủ dự án chọn dùng Git checkout và PRD chính thức cho B1. Kiểm tra lại sau khi xác nhận hướng đi vẫn chỉ thấy `docs/` trong root được chỉ định.

Khi có Git checkout và PRD trong root đã chỉ định, kiểm tra manifest, lockfile, scripts, startup và ledger. Xác nhận DB test tách biệt trước khi kết nối. Nếu có dữ liệu sẵn, xác minh schema và khả năng backup/restore trước mọi thay đổi có thể ảnh hưởng dữ liệu. Sau đó chạy theo script của checkout, xác minh migration và seed trên môi trường test, khởi động hai ứng dụng, kiểm login/logout, quyền API và layout, rồi lưu kết quả build, typecheck và các ca `BASE-01`, `AUTH-01`, `AUTH-02` và `RELEASE-01`. [Kế hoạch kiểm thử](08_TEST_PLAN.md) · [Triển khai](10_DEPLOYMENT_PLAN.md)

## Quan sát A4 trước khi có mã ứng dụng

| Kiểm tra | Kết quả A4 |
|---|---|
| Workspace | Root `C:\KLTN\hoperHub` chứa `docs/` với 14 tệp Markdown. Đây là phạm vi kiểm tra. |
| Git | Không có `.git`. Git trả lỗi không nhận diện repository. Commit, nhánh và trạng thái worktree chưa xác minh được. |
| PRD và brand | Tìm đệ quy `Hoper_English_PRD_v1.0.*` trong `docs/` có 0 kết quả. Brand Strategy đã duyệt, README và AGENTS.md không xuất hiện trong inventory. |
| Bằng chứng triển khai | Không có frontend, backend, manifest, lockfile, schema, SQL migrations, OpenAPI chạy thực tế, CI, fixture hoặc test thực thi được trong root. |
| Kiểm thử và vận hành | `NOT_RUN` cho build, CI, test ứng dụng, DB, browser, migration, pilot và restore. A4 chỉ rà tài liệu. |

## Mốc triển khai

**BLOCKED** dùng khi thiếu nguồn hoặc điều kiện xác minh. **NOT_STARTED** cần baseline để kết luận chưa có hiện thực. **PARTIAL** cần thấy trực tiếp một phần mã hoặc kết quả. **DONE** cần đủ tiêu chí và bằng chứng theo [Definition of Done](09_DEVELOPMENT_STANDARDS.md#definition-of-done). Trạng thái mốc bên dưới đo triển khai, dùng riêng trạng thái test trong [kế hoạch kiểm thử](08_TEST_PLAN.md).

| Mốc | Thực trạng xác minh | Cần để mở mốc |
|---|---|---|
| M0 · Audit & Architecture | BLOCKED | Nhận checkout Git, PRD và Brand Strategy đã duyệt. Ghi commit, chủ nguồn và đối chiếu phạm vi. |
| M1 · Foundation | PARTIAL | Có web, API, auth/RBAC cơ bản và MySQL tooling. Còn thiếu các phần trong bảng bằng chứng mới. |
| M2 · Public & Trial | PARTIAL | Website và intake đã kiểm trên MySQL local; phát hành chờ nội dung và consent được duyệt. |
| M3 · CRM & Admissions | PARTIAL | Kiểm đạt local cho B3; phát hành chờ PRD. Chuyển đổi đầy đủ và xung đột với lịch lớp thuộc B4/B5. |
| M4 · People | PARTIAL | Chức năng B4 kiểm đạt local. Nghiệm thu phát hành chờ nguồn đã duyệt; Enrollment thật thuộc B5. |
| M5 · Academic | PARTIAL | Phạm vi B5 đã kiểm đạt local. Nghiệm thu phát hành chờ PRD và chính sách pilot. |
| M6 · Tuition & Payments | PARTIAL | B6 thủ công kiểm đạt local; nghiệm thu phát hành và đối chiếu legacy còn mở. |
| M7 · Dashboard & Reports | PARTIAL | B7 kiểm đạt local với dữ liệu giả, phạm vi vai trò, ngày Việt Nam và VND/USD. Phát hành/đối soát legacy còn mở. |
| M8 · Integration, Testing & Documentation | PARTIAL | Hành trình liên thông và diễn tập restore local đạt; nghiệm thu PRD và readiness phát hành vẫn bị chặn. |

## Dấu vết khảo sát trước · Lịch sử

Bảng dưới là ảnh chụp lịch sử trước B1. Các đường dẫn mã cũ là dấu vết khảo sát và không áp dụng cho workspace hiện tại. Dùng bảng mốc phía trên và bằng chứng B1–B8 để đọc trạng thái hiện hành.

| Mô-đun | Xác minh lịch sử | Dấu vết cũ | Nội dung đã ghi lúc khảo sát |
|---|---|---|---|
| Website và đăng ký | BLOCKED | `frontend/app/(public)/forms.jsx`, `backend/api.js` public intake | Khớp `/vi`, `/en`, phiên bản consent và hợp đồng v1. |
| Xác thực và phân quyền | BLOCKED | `backend/db.js`, `backend/api.js` identity, `frontend/server-api.js` | Password reset, scope mã quyền và thí nghiệm thu hồi. |
| CRM và tuyển sinh | BLOCKED | `backend/api.js` leads, trials, convert. `frontend/workspace.js` | Lịch sử trạng thái, thử lại và điều kiện chuyển đổi. |
| Học viên và phụ huynh | BLOCKED | `backend/mysql/001-mvp.sql` students, guardians, join, enrollments | Chỉnh sửa hồ sơ, quyền theo trường và quy tắc vòng đời quan hệ. |
| Giáo viên | BLOCKED | `backend/api.js` teachers và assignments, `frontend/workspace-navigation.js` | Availability, scope giáo viên và hiển thị lịch. |
| Lớp, lịch và điểm danh | BLOCKED | `backend/api.js` classes, sessions, attendance. `backend/mysql/001-mvp.sql` | Kiểm thử concurrent placement, version, xung đột xuyên trial/lớp và mobile. |
| Học phí và thanh toán | BLOCKED | `backend/api.js` invoice/payment và `backend/mysql/001-mvp.sql` | Chuẩn hóa giá và công nợ, migration VND, hợp đồng v2 và báo cáo. |
| Dashboard và báo cáo | BLOCKED | `backend/api.js` reports/dashboard, `docs/openapi.json` | Chỉ tiêu theo vai trò, xác nhận khoản thu, ngày khóa kỳ và drill-down. |

Báo cáo trước ghi nhận lịch sử kiểm cú pháp 16 tệp JavaScript, đối chiếu tĩnh 112 operation theo OpenAPI và 9 định nghĩa test integration. Các số này thuộc baseline khảo sát khác. Đánh giá A4 không dùng chúng làm kết quả CI, nghiệm thu, hoặc số lượng endpoint mục tiêu của A2.

## Rà soát toàn bộ tài liệu

| Hạng mục | Kết quả và giới hạn |
|---|---|
| Nguồn và đường dẫn | Chuẩn hóa root trong chỉ mục và tiến độ. Tách nguồn lịch sử khỏi bằng chứng hiện tại. Các tệp thiết kế đã khóa phạm vi A4 được đọc để đối chiếu. |
| Liên kết và thuật ngữ | Rà liên kết nội bộ, anchor, tên thực thể và tên mô hình qua DB, API, sitemap và traceability. Chuẩn hóa `ClassMembership`, `Guardian` và `/[locale]` trong các tệp A4. |
| API, DTO và quyền | Đối chiếu route và quyền với controller và grant hiện có, phân biệt A2 đề xuất với B8 local. Không chạy lại smoke hay thay đổi trạng thái test trong lượt rà soát tài liệu. |
| WBS và kiểm thử | M3 nghiệm thu CRM và luồng chờ sau M2. Lịch thử cần nguồn Teacher đã xác minh. M5 nghiệm thu chuyển đổi và xung đột chéo sau M3/M4. M6 nghiệm thu với Enrollment thật. Test và mã roadmap có tham chiếu hai chiều. |
| Bao phủ PRD | BLOCKED. Chưa biết tổng số yêu cầu P0 gốc hoặc yêu cầu nào chưa được truy vết. Chín mã roadmap dùng tạm để rà nội dung. |

## Các quyết định và hợp đồng còn mở

| Việc cần chốt | Owner đề xuất | Khi cần |
|---|---|---|
| Checkout, PRD gốc, Brand Strategy và tiêu chí đồ án | Chủ dự án, chủ sản phẩm | M0 |
| Role và scope, TTL dữ liệu, consent vi/en, nội dung công khai | Chủ sản phẩm và phụ trách dữ liệu | M1–M2 |
| Điều kiện convert, liên kết hai chiều Guardian, projection lịch sử phân công và giới hạn Teacher | Tuyển sinh, học thuật và kỹ thuật | M3–M5 |
| Duyệt chính sách Finance V2, giảm giá, hoàn/đảo khoản thu, override theo Class và tương thích V1 nếu có nguồn legacy | Finance, sản phẩm và kỹ thuật | Trước pilot |
| KPI và trường drill-down, mốc cutoff, xử lý xác nhận muộn | Finance và phụ trách báo cáo | M7 |
| Hạ tầng, lịch lưu backup, email và mục tiêu phục hồi | Vận hành và chủ dự án | M1 cho test mail, M8 cho pilot |

Khi nguồn xuất hiện, hoàn tất M0 và bổ sung truy vết PRD. Tiếp theo, kiểm startup rồi chạy build và ca smoke trên môi trường tách biệt tại M1. Chỉ đổi trạng thái sau khi có bằng chứng tương ứng. [Kế hoạch](01_PROJECT_PLAN.md) · [ADR](12_ARCHITECTURE_DECISIONS.md)
