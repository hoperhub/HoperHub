# Kế hoạch kiểm thử Hoper Hub

**A4 · 02/12/2026 · Kế hoạch PROPOSED.** Mục tiêu là nghiệm thu một lớp P0 bằng dữ liệu giả lập. Kết quả chạy trên mã ứng dụng ở root được ghi riêng bên dưới. PRD gốc và Git baseline vẫn thiếu. [Tiến độ](13_IMPLEMENTATION_PROGRESS.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)

## Kết quả thực thi B8

**03/12/2026.** Windows, Node 26.4.0, npm 11.17.0, Next 16.5.0 production build, Nest, MySQL 8.4.13 loopback có TLS; nhiều fixture tách biệt, không có dữ liệu thật. Kết quả áp dụng cho workspace hiện tại, không phải CI hoặc staging.

| Ca / tầng | Kết quả chạy và phạm vi |
|---|---|
| Build, type, unit, lint | `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd test` (9/9), `node --check` cho hai smoke đã đổi: **PASS**. `npm.cmd run lint` trả Missing script; cả hai workspace chưa có công cụ lint cấu hình. `BASE-01` chỉ đạt phần local, không có CI/commit. |
| API, RBAC, hồi quy | **PASS local**: chạy các smoke B1–B7 qua Next proxy; B1 bật `HOPER_B1_LIFECYCLE_SMOKE=1`. Kiểm session thu hồi, Admin cuối, Origin, CSRF, scope hồ sơ, trial/lớp, chuyển đổi và placement, chuyên cần, race phân bổ, Decimal và báo cáo. `AUTH-01` chưa có invite; `AUTH-02` không có reset/mail, chỉ kiểm bảo vệ ghi. Các smoke có phép đếm cố định dùng fixture riêng. |
| OpenAPI | **PASS có giới hạn**: `GET /api/docs-json` trên Nest dev sinh 66 path. Đối chiếu đúng method của 14 operation chính; bổ sung metadata để Reports xuất đủ tám tham số query. Chưa đối chiếu toàn bộ schema/response với baseline client. |
| `E2E-01` | **PASS local, V2 Finance**, hai cách: API-only và kết hợp trình duyệt/API. Luồng trình duyệt bắt đầu từ form tiếng Việt; dùng cùng mã nhận trong [journey smoke](../backend/test/journey-smoke.mjs), qua Lead NEW, phân công, tư vấn, đặt và kết luận Trial, tạo/liên kết People, Enrollment, phân công Teacher, ClassSession. Teacher lưu `PRESENT` và ghi chú trên giao diện. Hóa đơn, xác nhận và phân bổ qua API; báo cáo và hóa đơn đọc lại bằng trình duyệt. Chỉ các timestamp của fixture được chỉnh để mô phỏng mốc bắt đầu; kết quả, quan hệ và tiền được ghi qua endpoint thật. |
| Đối soát `E2E-01` | Lần chạy cuối `TR-0cd3b1a5-10ff-466d-8b03-6f19fc076bf0`: 1 Lead, 1 Enrollment, 1 liên kết Guardian chính, 1 điểm danh; Invoice **1.200.000 VND**, Payment confirmed **400.000**, Allocation **400.000**, công nợ **800.000**. API kiểm số thực thu không đổi trước xác nhận, công nợ không đổi khi chỉ xác nhận, sau phân bổ giảm 400.000. Query join từ Lead đến Payment trả một dòng và đối chiếu payer là Guardian liên kết; Finance không mở lớp, Teacher nhận 403 ở tài chính. API-only còn kiểm replay cùng key cho yêu cầu học thử; cả hai chế độ kiểm replay chuyển đổi. |
| `INTAKE-01`, `A11Y-01` | Form vi/en đều gửi thật và trả mã. Playwright kiểm nút gửi bằng Enter, focus tới cảnh báo lỗi, nhãn/checkbox, đăng nhập bằng Enter, lưu điểm danh và đọc lại sau reload. Kiểm chiều rộng 320/390/768/1024/1440 không tràn ngang ở Trial EN và báo cáo Finance, Teacher tại 390. **PARTIAL**: chưa có trình đọc màn hình, kiểm tương phản/zoom 200%/reduced motion đầy đủ, ma trận nhiều trình duyệt hoặc chứng nhận WCAG. |
| Migration, `RELEASE-01`, `REC-01` | **PASS local**: migration 001–007 trên schema mới, chạy lại không áp lại, seed chạy lại; migration recheck sau khi fixture có dữ liệu. Dump nhất quán bằng `mysqldump --single-transaction` và nhập bằng `mysql` sang schema mới trên MySQL cách ly: checksum khớp 36 bảng, kiểm 58 FK và đối soát VND/điểm danh. Dump + import 1.203 ms trên fixture nhỏ. Live 200; ready 503 trước restore, 200 sau restore. **PARTIAL**: không phải backup mã hóa, restore sang host khác, RPO/RTO production hay HTTPS staging. |
| Chưa xác minh | `PAY-04`, phần legacy của `REG-01`/`REPORT-02`: không có schema/client/baseline V1. Chưa chạy tải 20 phiên, staging/TLS origin thật, luồng mail hoặc đối soát có dữ liệu sản xuất. Không có PRD gốc để ký duyệt coverage. |

Sửa trong B8: login có phương thức POST ngay trong HTML trước khi JavaScript sẵn sàng (thêm assertion hồi quy); thông báo điểm danh/ghi chú ở live region sống qua lần tải lại dữ liệu. Trên trình duyệt đã kiểm lại thấy “Đã lưu điểm danh.” sau commit và dữ liệu còn sau reload.

## Môi trường, dữ liệu và trách nhiệm

Kỹ thuật chuẩn bị fixture, contract và pipeline. QA hoặc người review độc lập tái chạy luồng P0 và ghi kết quả. Chủ nghiệp vụ xác nhận tiêu chí sản phẩm. Vận hành xác nhận rollout và restore.

| Môi trường | Mục đích | Dữ liệu và điều kiện |
|---|---|---|
| Local | Unit, UI component, kiểm tra DTO và phát triển | Phiên bản Node theo CI, npm lockfile chính thức. Dữ liệu giả lập. Kiểm tra thời gian với đồng hồ kiểm soát. |
| CI | Build, kiểm tra kiểu/lint theo phần áp dụng, Node/MySQL integration, kiểm tra hợp đồng API và Playwright | MySQL 8.4, schema dùng một lần với quyền tạo/xóa tách biệt. Tài khoản và email mẫu. Chạy browser test trên cùng artifact và origin kiểm thử. |
| Staging | Acceptance, phân quyền, migration rehearsal, smoke test và khôi phục | Cấu hình như production, hostname khác. Không gửi email ra ngoài khi kiểm thử mặc định. Dùng fixture đã duyệt và sao lưu tách biệt. |
| Production | Smoke test đọc theo quyền sau phát hành | Giới hạn vào health, tải trang công khai và kiểm tra tài khoản vận hành đã duyệt. Lên kế hoạch riêng cho mọi kiểm thử tạo bản ghi. |

Nếu checkout xác nhận có fixture pilot, tái sử dụng bản giả lập và mở rộng theo từng ca. Mỗi ca khởi tạo fixture riêng và ghi danh sách seed/cleanup để chạy độc lập. Có hai lớp, hai giáo viên, một giáo viên dạy thay, một người giám hộ liên kết hai học viên, một học viên chuyển lớp, một lớp hết chỗ và dữ liệu VND/USD riêng. Các con số trong bảng ca kiểm thử là **fixture**, dùng để so khớp số dư. Cố định UTC và ngày Việt Nam khi kiểm thử ranh giới 00:00 giờ Việt Nam.

## Tầng kiểm thử

- **Unit** dùng `node:test` hiện có hoặc test runner đã được duyệt cho module TypeScript. Kiểm tra chuyển trạng thái, khoảng thời gian nửa mở, độ chính xác VND/USD, quyền và công thức báo cáo.
- **Integration và API** kiểm tra MySQL thật với schema tách biệt. Gửi request qua NestJS và proxy ở ca tương ứng. Kiểm tra status, DTO, lỗi, header, dữ liệu đã commit, rollback và OpenAPI parity. Với ca đồng thời, chờ cả hai request hoàn tất và đọc lại từ kết nối khác.
- **End-to-end** dùng Playwright chạy các luồng có giá trị từ trình duyệt. Kiểm tra cả `/vi`, `/en`, màn hình 320, 390, 768, 1024 và 1440 CSS px, các vai trò và deep link sau tải lại.
- **RBAC và DB integrity** kiểm tra từng verb, từng ID, projection và số tổng theo scope. Kiểm tra unique/FK, version, lịch giao nhau, rollback và số dư từ kết nối đọc riêng.
- **Regression** lưu baseline DTO, URL, semantics tài chính v1 và tập dữ liệu đã chạy. So hành vi trước/sau thay đổi trên artifact cùng cấu hình.
- **Accessibility** kiểm tra bàn phím, focus, label, live feedback, contrast, reduced motion và zoom. Mục tiêu WCAG 2.2 AA cho luồng thiết yếu. Ghi lỗi cần người kiểm tra thủ công cùng kết quả công cụ. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- **Hiệu năng** ghi kích thước fixture, runtime và cấu hình máy. Mục tiêu sơ bộ với 20 phiên nhân viên đồng thời là p95 dưới 500 ms cho API list, dưới 2 s cho lần tải API dashboard đầu. Ghi p95, tỷ lệ lỗi và wait time của DB. Ưu tiên tối ưu truy vấn khi không đạt.

## Ca kiểm thử P0

Test ID là mã ca kiểm thử nội bộ. Cột tham chiếu dùng mã roadmap được ghi lại trong [ma trận](11_REQUIREMENTS_TRACEABILITY.md). **0 ID PRD gốc được xác minh.** Toàn bộ ca đang chờ gắn ID chính thức. Khi nhận PRD, gắn nguyên văn ID đã duyệt vào từng ca hoặc thêm ca nếu phạm vi thay đổi. Các ca V2 đã có bằng chứng local theo mục B8. Nghiệm thu phát hành V2 và kiểm tương thích V1 cần phạm vi đã duyệt và nguồn legacy nếu có. Ghi rõ phiên bản API khi báo kết quả.

### Nền tảng, hợp đồng và bảo mật

| Test ID | Tầng | Roadmap tạm | Điều kiện và đầu vào | Thao tác | Kết quả mong đợi |
|---|---|---|---|---|---|
| `BASE-01` | Regression/CI | `MVP-01` | Checkout có commit, lockfile, môi trường test cách ly và fixture cố định. | Dựng từ lockfile trên CI sạch hai lần và khởi tạo fixture, thu log build, type/lint theo script repo. | Hai lần cùng phiên bản tool và schema, artifact gắn commit và manifest, seed chạy lại giữ dữ liệu dự kiến. |
| `UNIT-01` | Unit | `MVP-04`, `MVP-07` | Teacher có slot 09:00–10:00 ngày nghiệp vụ đã cố định. | So sánh 10:00–11:00, 09:59–10:30 và giờ kết thúc bằng giờ bắt đầu. | Khoảng liền kề được phép, khoảng giao nhau bị từ chối, thời lượng 0 không hợp lệ. Đổi sang UTC giữ đúng ngày nghiệp vụ. |
| `UNIT-02` | Unit | `MVP-08`, `MVP-09` | USD 0.10 và 0.20, VND 400000. tài chính V2 đã duyệt. | Cộng bằng Decimal và kiểm parse JSON số, USD ba số lẻ, VND phần lẻ. | Tổng USD là chuỗi "0.30". Giữ USD và VND tách biệt. Giá trị sai scale hoặc sai kiểu bị từ chối. |
| `AUTH-01` | Integration/RBAC | `MVP-02` | A, người được mời, phiên active, một Admin active cuối. | Mời qua POST /users, nhận invite, login, khóa user. thử dùng phiên cũ và vô hiệu Admin cuối. | Mời và kích hoạt đúng vai trò, phiên cũ trả 401, thao tác Admin cuối trả 409 LAST_ADMIN, có audit đã lược dữ liệu. |
| `AUTH-02` | API/Integration | `MVP-02` | User active, email không tồn tại, mail sink, session cookie cùng origin. | Gọi reset/request với cả hai email. Dùng token hai lần, sau đó gọi API bằng phiên cũ. Thử browser write với Origin sai và với Origin đúng/token CSRF thiếu hoặc sai. | Hai email có cùng phản hồi 202. Complete hợp lệ 204, lần hai 400 INVALID_TOKEN, phiên cũ 401. Ghi thiếu bảo vệ trả 403 và DB không đổi. |
| `API-01` | API/Contract | `MVP-01`, `MVP-02`, `MVP-03` | OpenAPI/handler đã xác minh và fixture 26 Lead, O chỉ thấy 2 được giao. | Gọi GET /leads với bộ lọc hợp lệ, page/limit cực trị và tham số lạ. Gửi DTO sai hoặc thừa trường qua proxy, đối chiếu shape. | Danh sách có page/limit, total=2 trước cắt trang theo scope. Query/DTO sai 400 theo hợp đồng. Request ID phản hồi khớp log. |
| `RBAC-01` | API/RBAC | `MVP-02`, `MVP-03`, `MVP-05`, `MVP-06`, `MVP-07`, `MVP-09` | Hai O có Lead khác nhau, A, L, T chính và T dạy thay, một F. | Đọc list và URL chi tiết Lead/Student, thử Admin mở dữ liệu nghiệp vụ, đối chiếu roster lớp và buổi của T thay. | O không thấy ID và tổng của người khác. A chỉ có danh tính/audit/dashboard danh tính. Teacher dạy thay chỉ đọc buổi được gán. Thiếu grant 403, ngoài scope dùng 404 theo policy. |
| `RBAC-02` | API/RBAC | `MVP-02`, `MVP-08`, `MVP-09` | Fixture quyền tài chính có quyền đọc, ghi, xác nhận, phân bổ riêng theo cơ chế policy test. | Thử thao tác vượt grant trên Payment/Invoice và drill-down. Kiểm tra F không dùng GET /classes còn Report chỉ cho section finance. | Không ghi được nếu thiếu grant hoặc Invoice ngoài scope. Báo cáo không lộ tổng/trường ngoài phạm vi. Kiểm DB và audit sau từ chối. |

### Website, tuyển sinh và hồ sơ

| Test ID | Tầng | Roadmap tạm | Điều kiện và đầu vào | Thao tác | Kết quả mong đợi |
|---|---|---|---|---|---|
| `INTAKE-01` | E2E/API | `MVP-03` | Program đã công bố, consent hiện hành, khách giả lập vi/en, phiên M. | Gửi form từ /vi/trial và /en/trial với hai học viên khác nhau. | Mỗi lần trả 201 chỉ gồm reference. M thấy Lead và nguồn tương ứng. |
| `INTAKE-02` | API/DB-integrity | `MVP-03` | Hai học viên chung email Guardian, key K và DTO hợp lệ. | Gửi đồng thời cùng K/body, dùng K với body khác, rồi dùng key mới cho học viên thứ hai. | Hai retry cùng kết quả, cùng K khác body trả 409 IDEMPOTENCY_CONFLICT, học viên thứ hai có Lead riêng. |
| `INTAKE-03` | E2E/Accessibility | `MVP-03` | Mobile 390 CSS px, consent sai version và kênh liên hệ sai. | Gửi form qua bàn phím, sửa lỗi, mô phỏng mất phản hồi và thử lại đúng payload/key. | Lỗi theo trường được đọc, focus đúng, bản ghi chỉ tạo một lần sau khi sửa hợp lệ, UI chỉ hiện mã tiếp nhận. |
| `CRM-01` | Integration/RBAC | `MVP-03` | Lead từ M2, Lead tạo nội bộ với fixture, M, O được giao và O khác. | M tìm, lọc và phân trang, tạo/sửa Lead rồi phân công. O được giao ghi note và lịch hẹn, xác nhận liên hệ, sau đó đóng có lý do. Thử chuyển thẳng Lead mới sang ENROLLED và thử đọc/sửa Lead ngoài scope. | Nguồn M2 giữ nguyên. Kết quả tìm kiếm và tổng theo scope. Lịch hẹn và lịch sử trước/sau giữ đúng actor. Chuyển sai hoặc ngoài quyền bị từ chối, trạng thái và dữ liệu nghiệp vụ giữ nguyên. |
| `TRIAL-01` | Integration/API | `MVP-04` | Hai Lead đủ điều kiện, một Teacher active có TrialBooking, một slot hợp lệ, T phụ trách và T khác. | Đặt hai lịch thử giao nhau rồi chọn giờ khác. Đổi lịch với version cũ và version hiện hành. Ghi tham dự hoặc vắng bằng fixture riêng, kèm kết quả/phản hồi theo hợp đồng. | Trùng giờ hoặc version cũ bị từ chối, dữ liệu giữ nguyên. Lịch hợp lệ cập nhật đúng Lead, TrialBooking và lịch sử trong transaction. Chỉ T phụ trách thấy projection được cấp. Kiểm giao với ClassSession ở `SCHED-01`. |
| `CONVERT-01` | Integration/DB-integrity | `MVP-05` | B4/B5 đã tích hợp. Trial đủ điều kiện, Guardian trong scope, Lead chưa convert và Class hợp lệ. | Gửi đồng thời hai request có class_id và cùng key/body, sau đó thử một key khác. Dùng fixture lớp đầy để kiểm rollback. | Chỉ một Enrollment và placement, Lead ENROLLED và audit nhất quán. Replay trả kết quả cũ. Lớp đầy giữ nguyên hồ sơ liên kết, ghi danh, placement và trạng thái Lead trước lần thử. |
| `CONVERT-02` | API/UI/DB-integrity | `MVP-05` | B3, Lead đủ điều kiện và actor có quyền nhưng B4 hoặc B5 chưa tích hợp. | Mở chi tiết Lead, kiểm trạng thái chờ. Nếu route chuyển đổi đã expose, gọi trực tiếp và kiểm các bản ghi trước/sau. | UI nêu lý do chờ. Khi thiếu domain, API không trả kết quả chuyển đổi thành công. Lead giữ trạng thái nghiệp vụ và không phát sinh Student, Guardian, Enrollment hoặc lịch sử báo thành công. |
| `PEOPLE-01` | Integration/RBAC | `MVP-05`, `MVP-06` | Hai Student, hai Guardian, M/O có quyền, T được phân công một lớp. | Gắn một Guardian với hai Student và thêm Guardian thứ hai. Lặp cặp đang active, kết thúc một quan hệ, đọc roster bằng T. | Lặp cặp trả 409 LINK_EXISTS, kết thúc giữ lịch sử, T chỉ nhận projection roster. |
| `TEACH-01` | API/Integration | `MVP-06` | M/L có teacher.manage. O có quyền đọc projection tối thiểu. | PUT /teachers/{id}/availability với cửa sổ chồng và sau đó với dữ liệu hợp lệ. O thử PUT, T tự đọc hồ sơ trong scope. | Dữ liệu chồng bị từ chối, bản hợp lệ giữ lịch sử trước ngày hiệu lực và không tự đổi các buổi đã đặt. O không có quyền ghi. |

### Lớp, lịch và chuyên cần

| Test ID | Tầng | Roadmap tạm | Điều kiện và đầu vào | Thao tác | Kết quả mong đợi |
|---|---|---|---|---|---|
| `CATALOG-01` | API/DB-integrity | `MVP-06` | Program A và B, Level thuộc B, M/L và O. | Tạo Class thuộc A có Level của B, thử code trùng trong cùng Program, thử công bố Program retired. | Quan hệ sai bị từ chối, unique code giữ theo Program, chỉ Program active đã công bố đi vào PublicCatalogDto. |
| `ENROLL-01` | Integration/DB-integrity | `MVP-05`, `MVP-06` | Hai Enrollment hợp lệ tranh một chỗ, lớp đích khác còn chỗ. | Gửi placement đồng thời, chuyển Enrollment thành công theo ngày hiệu lực, rồi thử ngày hồi tố làm đổi roster đã điểm danh. | Một placement đầu thành công, lịch sử ClassMembership và Attendance cũ còn nguyên, thao tác hồi tố xung đột bị chặn. |
| `SCHED-01` | Integration/API | `MVP-04`, `MVP-07` | Teacher có assignment và Lead hợp lệ, ngày nghiệp vụ cố định. | Tạo ba buổi lặp và replay key, sửa riêng buổi hai. Gửi song song một TrialBooking và ClassSession trùng giờ cùng Teacher trên hai kết nối. | Không nhân đôi chuỗi, hai buổi khác giữ nguyên. Chỉ một writer chiếm khoảng giờ, writer còn lại trả lỗi và không ghi batch dở. |
| `ATT-01` | E2E/DB-integrity | `MVP-07` | Session có hai Student, T đã gán, mobile 390 CSS px. | PUT toàn bộ tập điểm danh, lưu note với version mới trả về, tải lại. | Mỗi cặp (session_id, student_id) có đúng một hàng, không ghi chồng, version tăng sau mỗi lệnh, note đúng và UI báo đã lưu sau commit. |
| `ATT-02` | API/RBAC | `MVP-07` | T ngoài scope, T dạy thay hợp lệ, Student ngoài roster và version cũ. | Gọi PUT attendance với các fixture riêng và kiểm DB sau mỗi lần. Sau đó dùng roster/version đúng bằng T dạy thay. | Ngoài scope bị từ chối, roster sai không ghi, version cũ trả 409 STALE_VERSION. T dạy thay chỉ ghi buổi được giao trong cửa sổ được phép. |

### Học phí và báo cáo

| Test ID | Tầng | Roadmap tạm | Điều kiện và đầu vào | Thao tác | Kết quả mong đợi |
|---|---|---|---|---|---|
| `INV-01` | API/DB-integrity | `MVP-08` | Enrollment và TuitionPlan hiệu lực trong V2 đã duyệt. | Tạo nháp hai lần, phát hành, kết thúc hiệu lực plan rồi tạo giá khác cho kỳ sau. | Một Invoice mỗi Enrollment/kỳ. InvoiceItem đã phát hành giữ giá snapshot. Ngày/kỳ sai bị từ chối. |
| `PAY-01` | API/Integration | `MVP-08` | Invoice issued V2 VND 1200000 và khoản thu 400000. | POST Payment, xác nhận, rồi phân bổ, đọc lại sau từng bước. | Recorded không tăng thực thu. Confirmed tăng thực thu 400000, chưa giảm công nợ. Phân bổ đưa công nợ còn 800000 và giảm unapplied tương ứng. |
| `PAY-02` | API/DB-integrity | `MVP-08` | Tạo độc lập Invoice V2 VND 1200000 đã phân bổ 400000. | Ghi, xác nhận và phân bổ 800000. Gửi lại đúng key/body của lô, rồi đọc hóa đơn. | Replay trả cùng batch_id, không sinh dòng khác. Outstanding là chuỗi "0". Tổng VND đã phân bổ là "1200000". |
| `PAY-03` | Integration/DB-integrity | `MVP-08` | Hai Payment confirmed V2 cùng VND, một Invoice VND còn dư 800000 và một Invoice USD. mỗi lô định dùng hết 800000. | Gửi thử lô trộn VND/USD, rồi gửi hai lô VND đồng thời tranh số dư cuối. | Batch lệch tiền tệ rollback toàn bộ. Chỉ một lô VND thành công, lô còn lại 409 ALLOCATION_LIMIT, không số dư âm hoặc vượt Payment. |
| `PAY-04` | Regression/Migration | `MVP-08` | Bản sao legacy giả lập có receipt đã đối soát và chưa có bằng chứng. | Rehearse backfill trên schema cách ly, chạy lại cùng batch, so ID, số dư từng Invoice, tổng và dòng theo kỳ. | Không mất hoặc nhân đôi dữ liệu. Khoản chưa rõ vào danh sách đối chiếu. V1 giữ kiểu và nghĩa cũ đến cutover. |
| `REPORT-01` | API/Integration | `MVP-09` | Student có nhiều lịch sử lớp, khoản recorded và confirmed, một phân bổ sau cutoff, VND và USD. | Đọc V2 Dashboard/Reports theo kỳ và section, đối chiếu trực tiếp từng nguồn đã scope. | Đếm Student duy nhất, recorded không tính thực thu, phân bổ sau cutoff không thay dư tại cutoff, VND/USD tách riêng. |
| `REPORT-02` | Regression/RBAC | `MVP-09` | Sáu role A/M/L/O/F/T, v1 client, v2 staging sau phê duyệt. | Đọc dashboard mỗi vai trò, thử V2 report section ngoài quyền và truy drill-down. So snapshot hợp đồng v1 trước/sau. | Không lộ tổng hoặc dòng ngoài scope. A/T không có report, V1 giữ shape và semantics đã xác minh. |

### Nghiệm thu, accessibility và khôi phục

| Test ID | Tầng | Roadmap tạm | Điều kiện và đầu vào | Thao tác | Kết quả mong đợi |
|---|---|---|---|---|---|
| `A11Y-01` | Accessibility/E2E | `MVP-02`, `MVP-03`, `MVP-07`, `MVP-08` | vi/en, 320/390/768/1024/1440 CSS px, keyboard, screen reader và reduced motion. | Đi qua login, form học thử, agenda/điểm danh và confirm hóa đơn. Kiểm label, lỗi, focus trở lại, tương phản và reflow ở 200%. | Luồng thiết yếu hoàn thành bằng bàn phím. Trình đọc thông báo lỗi/thành công. Focus hiện rõ và không bị che. Báo riêng kết quả công cụ và kiểm tay. |
| `REG-01` | Regression/Contract | `MVP-01`, `MVP-03`, `MVP-08`, `MVP-09` | URL legacy, consumer v1, tài khoản và dữ liệu đã giả lập. | Kiểm redirect /chuong-trinh và /dang-ky-hoc-thu, thử program hợp lệ và vô hiệu, so tài chính v1 trong giai đoạn tương thích. | Redirect giữ chương trình hợp lệ. Consumer v1 giữ DTO số nguyên VND và semantics đã ghi tại baseline. |
| `RELEASE-01` | Integration/Regression | `MVP-01`, `MVP-02` | Staging HTTPS, release phase P0, DB test lệch schema và worker P1/P2 giả. | Kiểm probe live/ready khi schema lệch, cookie/Origin qua proxy, UI và API ngoài phase, quan sát worker. | Live vẫn phản ánh tiến trình, ready 503 khi schema lệch. Cookie đúng cấu hình. API/UI không mở phần ngoài P0 và worker không phát tác vụ ngoài phase. |
| `E2E-01` | E2E | `MVP-03`, `MVP-04`, `MVP-05`, `MVP-06`, `MVP-07`, `MVP-08`, `MVP-09` | Một lớp pilot giả lập, đủ role và hợp đồng tài chính được duyệt. | Học thử → phân công → trial → convert → placement → tạo buổi → attendance → Invoice/Payment → Dashboard. | Liên kết truy được theo ID từng bước, số dư và chuyên cần khớp dữ liệu nguồn. Với v1 kiểm đối soát, với v2 kiểm xác nhận và phân bổ. |
| `REC-01` | Recovery/DB-integrity | `MVP-01`, `MVP-09` | Backup mã hóa và môi trường khôi phục riêng, biết mốc giao dịch cuối. | Restore, kiểm ledger, FK, liên kết, số dư/kỳ/currency, quyền và khôi phục phiên theo chính sách. | Đối soát khớp, hồ sơ ngoài scope không lộ, ghi RPO/RTO thực. Mục tiêu đề xuất RPO 24 giờ và RTO 4 giờ. |

## Chạy, phân loại lỗi và chấp nhận

1. Ghi commit, môi trường, phiên bản schema, fixture, vai trò, múi giờ và API version. Chạy build/type/lint theo script xác minh, sau đó unit, integration MySQL, API và E2E. Dùng fixture tách biệt cho các ca ghi đồng thời và restore.
2. Mỗi lần chạy lưu Test ID, ID PRD khi đã có, thời điểm, input đã lược, expected, actual, request ID và vị trí log. Trạng thái chạy gồm `PASSED`, `FAILED`, `BLOCKED` cho lần chạy bị chặn và `NOT_RUN` khi chưa chạy.
3. S0 gồm mất dữ liệu, sai số dư hoặc lộ quyền. S1 chặn luồng P0, S2 có cách làm thay thế, S3 là lỗi trình bày nhẹ. Ghi owner, điều kiện tái hiện và phiên bản, dùng fixture giả lập.
4. Nghiệm thu khi tất cả ca áp dụng cho yêu cầu P0 đã duyệt đều có bằng chứng đạt, không còn S0/S1, ca không áp dụng có lý do được duyệt, restore và đối soát có bằng chứng. Cập nhật [tiến độ](13_IMPLEMENTATION_PROGRESS.md) và [truy vết](11_REQUIREMENTS_TRACEABILITY.md).
