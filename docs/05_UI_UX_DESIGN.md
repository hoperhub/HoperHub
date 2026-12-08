# 05 · Thiết kế UI/UX

**Đặc tả hiện hành của workspace** nằm tại [Design System](DESIGN_SYSTEM.md) và [Quy tắc UI/UX](UI_UX_GUIDELINES.md). Tài liệu này giữ các yêu cầu nghiệp vụ, sitemap tham chiếu và lịch sử A3/B8. Các mô tả Admin và tài khoản trong ghi nhận cũ được đối chiếu với mã hiện tại trong [Audit refactor](UI_TEMPLATE_AUDIT.md).

**Thiết kế A3 và đối chiếu B8 · 03/12/2026.** Bảng chứa màn hình local và đề xuất. Invite, reset và màn hình quản trị users/audit còn thuộc thiết kế. PRD và Brand Strategy vẫn chưa được xác minh. [Nguồn](00_DOCS_INDEX.md) · [Sitemap](06_SITEMAP_USER_FLOWS.md) · [Tiến độ](13_IMPLEMENTATION_PROGRESS.md)

## Phạm vi và nguồn của bản đề xuất

**ĐỀ XUẤT · 03/12/2026.** Các mục mang nhãn “Đề xuất” áp dụng trạng thái này cho toàn bộ nội dung bên dưới, kể cả wireframe và tiêu chí nghiệm thu. Các bảng A3 và ghi nhận B8 được giữ để đối chiếu.

Chưa tìm thấy PRD gốc `docs/Hoper_English_PRD_v1.0.*` hoặc Brand Strategy trong workspace. Phạm vi và quyền tạm đối chiếu theo kiến trúc, sitemap, RBAC và ma trận truy vết. Khi có PRD, đối chiếu từng luồng với ID yêu cầu và xác nhận lại tiêu chí trước khi ký duyệt. [Chỉ mục](00_DOCS_INDEX.md) · [Kiến trúc](02_SYSTEM_ARCHITECTURE.md) · [Sitemap](06_SITEMAP_USER_FLOWS.md) · [RBAC](07_AUTH_RBAC_SECURITY.md) · [Truy vết](11_REQUIREMENTS_TRACEABILITY.md)

Frontend hiện dùng Next.js App Router, CSS và `system-ui`. `RootLayout` dùng khung `shell` chung, `WorkspacePanel` hiển thị liên kết theo vai trò và tải `Reporting`. Các module `Crm`, `Directory`, `Academic` và `Finance` đã có danh sách, chi tiết và form nghiệp vụ local. Sidebar thống nhất, lịch tuần dạng lưới và các component mapping dưới đây thuộc thiết kế đích. [Root layout](../frontend/app/layout.tsx) · [WorkspacePanel](../frontend/app/workspace-panel.tsx) · [CRM](../frontend/app/admissions/crm.tsx) · [Danh bạ](../frontend/app/people/directory.tsx) · [Học vụ](../frontend/app/academic/academic.tsx) · [Tài chính](../frontend/app/finance/finance.tsx) · [Báo cáo](../frontend/app/reporting/reporting.tsx)

- [Hệ thống thiết kế đích và component mapping](#đề-xuất-hệ-thống-thiết-kế-đích)
- [Đặc tả và tiêu chí cho 14 màn hình](#đề-xuất-đặc-tả-và-nghiệm-thu-14-màn-hình)
- [Các quyết định cần phê duyệt](#đề-xuất-các-quyết-định-cần-phê-duyệt)

## Nguyên tắc tương tác

Lấy cảm hứng từ các ứng dụng năng suất như TickTick ở cách nhóm công việc, xem lịch, chuyển từ danh sách sang chi tiết và tiếp tục đúng vị trí. Hoper dùng bố cục, icon, màu, văn bản và tài sản riêng. Dùng một sidebar theo vai trò, một topbar, một vùng công việc chính. Một CTA chính cho mỗi bước, ví dụ “Đặt lịch thử” trên Lead đủ điều kiện và “Phân bổ” khi khoản thu đã xác nhận. Chọn bảng và agenda làm mặc định cho P0.

## Hệ token và nhận diện

**Chờ Brand Strategy.** Các giá trị dưới đây là ứng viên từ bản đặc tả trước. Chủ sản phẩm duyệt logo, tên hiển thị, hình giáo viên, copy hai ngôn ngữ và các cặp màu trước phát hành. Mỗi token có vai trò ngữ nghĩa để thay hệ màu tại một nơi.

| Nhóm | Token đề xuất | Quy tắc |
|---|---|---|
| Thương hiệu | `brand #0666D9`, `brand-ink #162A55`, `accent #F9CD23` | CTA dùng brand và chữ trắng. Accent vàng đi với brand-ink. Dùng accent có giới hạn trên public. |
| Nền, chữ và viền | `surface #FFFFFF`, `canvas #F7F8FA`, `border #E5E7EB`, `control-border #858B96`, `text #242424`, `muted #60646C`, `link #064EAE` | Dùng control-border cho biên nhận diện input, border cho đường phân cách. Link trong đoạn có gạch chân. |
| Trạng thái | `success #165736 / #E8F5EE`, `danger #88243B / #FCECEE`, `warning #674600 / #FFF3CD`, `info #162A55 / #EAF2FF` | Mỗi badge có chữ. Bảng lịch dùng màu cùng nhãn trạng thái và giờ. |
| Tương tác | `focus #064EAE`, `selected #EAF2FF`, outline 2 px, offset 2 px | Dùng vòng focus rõ trên surface và control. Hover, selected, disabled và pending có dấu hiệu riêng. |
| Typography | Public Poppins cho tiêu đề 32/40 đến 48/56 px. Hub dùng Inter. H1 24/32, H2 18/26, body 14/20, metadata 12/16 px. | Fallback system sans. Kiểm tra dấu tiếng Việt và chữ ở zoom. Các số tiền, giờ và KPI dùng chữ số đồng độ rộng. |
| Spacing, size | 4, 8, 12, 16, 24, 32, 48 px. Radius control 6, panel 8, card public 16. | Topbar 56 px, sidebar desktop 232 px, rail tablet 56 px, control 40 px desktop và vùng chạm chính tối thiểu 44 px. |
| Icon và chuyển động | Icon nét 16–20 px, một bộ có giấy phép. Overlay dùng shadow nhẹ, chuyển tiếp 150 ms. | Icon-only cần accessible name, nút nguy hiểm có nhãn chữ. Tắt chuyển động theo reduced motion. Dùng light cho pilot. Dark theme cần duyệt và kiểm riêng. |

**Token đang chạy local.** CSS dùng `system-ui`, `--canvas: #f7f8fa`, `--surface: #fff`, `--text: #162a55`, `--muted: #545a66`, `--border: #dce2ec`, `--brand: #0666d9` và `--focus: #064eae`. Public khai báo `--public-accent: #f9cd23`. Poppins/Inter và các giá trị thiết kế ở bảng trên đang chờ duyệt. [CSS dùng chung](../frontend/app/site.css) · [CSS public](../frontend/app/public-site/public.css)

## Layout, sidebar và topbar

| Layout | Thành phần và thứ tự |
|---|---|
| Public | Header có logo duyệt, nhóm Chương trình/Phương pháp/Trải nghiệm và chọn ngôn ngữ có tên text. CTA Học thử xuất hiện theo trạng thái tiếp nhận. Footer có Liên hệ, Quyền riêng tư và Đăng nhập. Layout không cần phiên. |
| Auth | Cột tối đa 400 px, logo và liên kết về website, heading rồi form. Quên mật khẩu và đường quay lại bằng link. Trang có token áp dụng no-store và no-referrer theo A2. Đọc token vào bộ nhớ của form, bỏ khỏi URL sau khi nhận và giữ ngoài telemetry. |
| Hub và Admin kỹ thuật | Sidebar nhóm Tổng quan, Tuyển sinh, Danh bạ, Học vụ, Tài chính, Báo cáo theo grant. Admin kỹ thuật có nhóm tài khoản và audit. Topbar gồm breadcrumb hoặc tiêu đề, thao tác theo trang và menu tài khoản. Tìm kiếm nằm trong toolbar của module hỗ trợ q. |
| Teacher | Sidebar gọn gồm Tổng quan, Lịch, Lớp và Học thử. Mobile dùng topbar/tabs dẫn tới Lịch, Lớp và Học thử. Buổi sắp tới và roster theo phân công ở đầu vùng làm việc. |
| Portal gia đình · P1 dự kiến | Layout riêng, chọn hồ sơ được xác minh rồi mở lịch, tiến bộ và nội dung đã công bố. Ẩn trong P0. Chi tiết route còn chờ duyệt. |

Topbar nhận tên và vai trò từ ActorDto. Điều hướng dùng `aria-current`, landmark và skip link. Sidebar thu gọn giữ accessible name. Những lựa chọn hiển thị theo quyền action và policy tài nguyên tại [RBAC A2](07_AUTH_RBAC_SECURITY.md). Endpoint quyết định quyền kể cả link chia sẻ, Back hoặc khôi phục tab. Khi đổi vai trò, khóa tài khoản hoặc hết phiên, xóa cache riêng tư và đóng panel. Hành động logout gọi CSRF flow của A2.

### Breakpoint và vùng làm việc

| Chiều rộng CSS | Hành vi |
|---|---|
| 320–639 px | Nav ở drawer, nội dung một cột, padding 16 px. Danh sách nghiệp vụ chuyển card theo thứ tự dữ liệu. Calendar dùng agenda. Form chi tiết là trang đầy đủ. Các thao tác lưu luôn có thể cuộn tới và không che focus. |
| 640–1023 px | Rail 56 px ở workspace khi đủ chỗ, padding 20–24 px. Giữ một vùng chính. Bảng chuyển card nếu cột quan trọng khó đọc. Form và dialog có chiều rộng tối đa theo nội dung. |
| 1024–1279 px | Sidebar 232 px, layout danh sách hoặc chi tiết riêng. Lịch tuần khi các cột còn đọc được. |
| Từ 1280 px | Có thể mở chi tiết cạnh danh sách, panel 360–480 px nếu vùng danh sách còn tối thiểu 560 px. Route chi tiết là URL chuẩn. Back/Forward cập nhật danh sách và selection, mở URL trực tiếp vẫn hiển thị được trang chi tiết. |

Tại 320, 390, 768, 1024 và 1440 CSS px, kiểm cả vi/en, chữ 200% và reflow. Dữ liệu ngữ cảnh giữ theo bộ lọc an toàn trong URL, cuộn/selection trong tab. Giữ từ khóa chứa thông tin liên hệ trong bộ nhớ, tránh đưa vào URL hoặc telemetry. Bảng so sánh cần giữ chiều cột có vùng cuộn riêng với nhãn. Cung cấp agenda cho thao tác lịch bằng bàn phím.

## Hợp đồng component dùng chung

| Component | Đầu vào và hành vi | Trạng thái, accessibility |
|---|---|---|
| AppShell, Sidebar, TopBar, PageHeader | Actor, nav theo grant, route hiện tại, breadcrumb, một primary action. Khi về danh sách, khôi phục filter/scroll đã lưu nếu cùng phiên và visible scope. | Loading shell không lộ nav riêng tư. Drawer quản lý focus, Esc và trả focus. PageHeader có một h1. |
| Button, FormField, FormErrorSummary | HTML form với label, required, help và errors theo mã/trường A2. Kiểm tra client trước gửi, server là nguồn quyết định. Button hỗ trợ primary, secondary, danger và icon-only. | Default, hover, focus, pending và disabled. Pending chỉ chặn thao tác trùng, dùng aria-busy ở vùng ghi. Summary nhận focus khi có nhiều lỗi, field dùng aria-describedby và aria-invalid. |
| SearchBar, FilterBar, Pagination | Chỉ dùng filters được API liệt kê, reset trang khi filter đổi, hiển thị số mục sau áp scope. Hủy request cũ khi nhập nhanh và giữ hàng hiện tại trong lúc tải filter mới. | Chip có tên xóa và nút xóa hết. Phân biệt N do bộ lọc với dữ liệu thực sự trống. Tổng không suy ra từ số hàng trang hiện tại. |
| DataTable, DataCard, StatusBadge | Column/row key rõ, ID ổn định, link mở chi tiết, số tiền căn phải. Sort chỉ khi hợp đồng hỗ trợ. Mobile dùng projection tương đương ở card. | Table HTML và header scope, aria-sort theo trạng thái thực. Badge dùng chữ, không dùng màu đơn độc. |
| DetailPanel, Drawer, ConfirmDialog, Tabs | Nhận ID hoặc route, action và dirty state. Panel đọc URL, form mutate bằng API. Dialog xác nhận hiển thị đối tượng và hệ quả, ví dụ số/kỳ hóa đơn khi phát hành. | Sau khi mở đưa focus vào heading hoặc trường đầu phù hợp. Modal quản lý focus và Esc, khôi phục trigger khi đóng. Cảnh báo nếu còn draft. |
| CalendarWorkspace, AttendanceEditor | Calendar nhận from/days và lớp/teacher/incomplete theo route. Hiển thị Asia/Ho_Chi_Minh, có ngày/tuần/agenda, nút lùi/tiến theo khung và “Hôm nay”. Attendance nhận roster, version và các enum present, late, excused, absent. | Chọn buổi bằng keyboard và agenda. Hiển thị mục chưa nhập riêng với absent. Gửi toàn bộ tập điểm danh dự định lưu, kiểm version, tải bản mới và so với draft khi conflict. |
| KpiCard, ChartPanel, EmptyState, ErrorState | KPI nhận kỳ, đơn vị, scope và liên kết drill-down nếu được quyền. Chart có tóm tắt/bảng tương đương. Lỗi có retry và request ID nếu có. | Zero có giá trị riêng, empty có hành động phù hợp. Cập nhật trạng thái qua role=status, lỗi cần chú ý qua role=alert. Không đọc lặp khi lọc liên tục. |

## Trạng thái chung và xử lý API

| Mã | Hiển thị và điều kiện |
|---|---|
| L · Loading | Skeleton giữ bố cục hoặc chỉ báo tải, vùng bận có aria-busy. Trang tĩnh dùng trạng thái tải route nếu cần. |
| N · Empty | Dữ liệu chưa có, bộ lọc không khớp hoặc phần chưa có nội dung. Nêu cách quay lại/xóa lọc theo ngữ cảnh. Form độc lập dùng trạng thái sẵn sàng B. |
| E · Error | 400 ưu tiên lỗi trường, 401 của trang riêng tư chuyển login với return path nội bộ hợp lệ, 403/404 dùng thông báo theo A2 và không lộ hồ sơ. 429 hiển thị hẹn thử lại nếu có. Lỗi kết nối/5xx có retry và request ID khi có. |
| B · Sẵn sàng hoặc đã tải | Nội dung đọc được và thao tác được cấp hiện rõ. Với màn chỉ đọc, B là trạng thái thành công. |
| P · Pending ghi | Giữ dữ liệu trên tab, chặn nhấp lại hành động đang chạy. Lấy CSRF token cho browser write có phiên; login, intake, invite/reset áp Origin và rate limit theo A2. |
| X · Conflict | 409 hiển thị nguyên nhân được phép, không giả báo đã lưu. Tải dữ liệu mới trước thao tác theo version hoặc số dư. |
| S · Success ghi | Chỉ hiển thị khi API xác nhận. Cập nhật projection và số liệu liên quan, thông báo ngắn qua live region. |

Intake, convert, tạo lịch và thao tác tài chính dùng cùng key khi retry đúng payload ở endpoint yêu cầu idempotency. Khi người dùng đổi payload, xác định trạng thái của yêu cầu cũ rồi dùng key mới cho yêu cầu mới. Với PUT attendance và lesson note, đọc lại buổi khi mất phản hồi trước khi gửi lại. Xóa draft nhạy cảm khi mất phiên hoặc quyền. [API A2](04_API_SPECIFICATION.md) · [CSRF và phạm vi](07_AUTH_RBAC_SECURITY.md)

## Đặc tả từng màn hình P0

Cột quyền ghi áp dụng thêm cho từng CTA. “Trong scope” bao gồm filter bản ghi và projection từng trường theo A2. Liên kết endpoint và entity theo route nằm trong [Sitemap A3](06_SITEMAP_USER_FLOWS.md).

### Public

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/[locale]` | Public | Đưa khách tới chương trình phù hợp | Giá trị → chương trình công bố → CTA, dùng PublicCatalogDto và copy duyệt | Đổi ngôn ngữ, xem chương trình, mở học thử | Chỉ locale vi/en, CTA gửi form phụ thuộc accepting_trials | L/N/E/B cho catalog, nội dung trang vẫn đọc được khi API lỗi | Hero và CTA một cột trên mobile |
| `/[locale]/about` | Public | Giới thiệu Hoper | Tiêu đề → thông tin trung tâm → đường dẫn phương pháp, nội dung duyệt | Mở Phương pháp hoặc Chương trình | Link nội bộ theo locale | N nếu bản dịch chưa phát hành, B khi có nội dung, E nếu lỗi tải trang | Một cột văn bản, ảnh tự co |
| `/[locale]/hoper-method` | Public | Giải thích phương pháp học | Tóm tắt → các bước → ví dụ đã duyệt | Đi tới Trải nghiệm hoặc Học thử | Chỉ dẫn tới tài liệu đã công bố | N nếu bản dịch chưa phát hành, B khi nội dung sẵn sàng, E nếu lỗi tải trang | Xếp dọc các bước, chữ và hình vẫn theo thứ tự đọc |
| `/[locale]/learning-experience` | Public | Cho khách hiểu hành trình học | Kỳ vọng → các mốc → chương trình liên quan, copy duyệt và catalog khi có | Xem chương trình hoặc mở Học thử | Link CTA giữ locale và chương trình hợp lệ | L/N/E/B cho chương trình gợi ý, nội dung cốt lõi vẫn đọc được | Timeline dọc trên mobile |
| `/[locale]/programs` | Public | So sánh chương trình đã công bố | Tiêu đề → thẻ Program từ PublicCatalogDto → CTA | Mở chi tiết hoặc Học thử | Chỉ liệt kê Program được công bố, label và slug từ catalog | L/N/E/B, N khi chưa có chương trình | Grid 1/2/3 cột theo chiều rộng |
| `/[locale]/programs/[slug]` | Public | Hiểu một chương trình trước khi đăng ký | Tên → mô tả đã duyệt → CTA cùng Program | Mở Học thử với program đã chọn, quay về danh sách | Slug phải khớp catalog công khai, trang không hợp lệ dùng 404 | L/E/B, N khi mô tả bổ sung chưa có, 404 nếu slug không công bố | CTA sau tóm tắt, nội dung một cột ở màn nhỏ |
| `/[locale]/teachers` | Public | Xem đội ngũ được công bố | Tiêu đề → tên, ảnh và giới thiệu đã duyệt → CTA | Mở Học thử | Nội dung biên tập có quyền sử dụng và đồng ý công bố | N khi chưa có hồ sơ công khai, B khi có nội dung, E nếu lỗi tải trang | Thẻ một cột, ảnh co theo khung |
| `/[locale]/contact` | Public | Tìm đúng kênh liên hệ | Tiêu đề → kênh liên hệ đã duyệt → giờ liên hệ nếu có | Gọi, gửi email hoặc mở Học thử | Dùng link tel/mailto hợp lệ từ cấu hình nội dung | N khi kênh đang cập nhật, B khi có nội dung, E nếu lỗi tải trang | Liên kết rộng, xuống dòng với địa chỉ dài |
| `/[locale]/privacy` | Public | Đọc cách xử lý dữ liệu trước khi đồng ý | Tiêu đề → phiên bản/ngày áp dụng → nội dung → kênh hỏi đáp | Quay lại form hoặc mở liên hệ | Bản hiển thị phải khớp consent_version đang cấp; chặn gửi ở form khi chưa có version duyệt | L/E/B nếu cần tải version, N khi chưa có thông báo có hiệu lực | Cột văn bản hẹp, mục lục gọn khi dài |
| `/[locale]/trial` | Public | Gửi đăng ký và nhận mã | Chọn Program → contact, channel, learner, availability tùy chọn → consent → gửi | Gửi, sửa lỗi, thử lại, sao chép mã tiếp nhận | Email hoặc điện thoại hợp lệ, consent_accepted true và đúng version, kiểm tra accepting_trials và 429 | L/N/E/B cho cấu hình, P khi gửi, X khi consent đổi, S chỉ hiện mã, giữ giá trị trên màn khi lỗi | Một cột, label trên input và lỗi ngay dưới trường |

### Auth

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/login` | Public, người có phiên hết hạn | Vào workspace phù hợp với role | Tiêu đề → email/mật khẩu → đăng nhập → quên mật khẩu | Đăng nhập, hiện/ẩn mật khẩu, dùng password manager | Email hợp lệ và độ dài theo A2, 401 dùng lỗi chung, 429 có hẹn thử lại nếu có | B khi form sẵn sàng, P khi đăng nhập, E khi lỗi, S chuyển /hub hoặc /teacher | Form một cột, chiều rộng tối đa 400 px |
| `/invite` · đề xuất | Người giữ token Invite | Kích hoạt tài khoản được mời | Tiêu đề → đặt mật khẩu → trạng thái kích hoạt | Đặt mật khẩu, tới login sau thành công | Mật khẩu 12–128 ký tự, token hợp lệ một lần theo server | B/P/E/S, lỗi token chung đưa hướng liên hệ Admin | Form một cột, không hiện token trên màn |
| `/forgot-password` · đề xuất | Public | Yêu cầu liên kết khôi phục | Tiêu đề → email → gửi → phản hồi chung | Gửi yêu cầu hoặc quay về login | Email hợp lệ, không suy ra tài khoản có tồn tại | B/P/E/S, S hiển thị thông báo chung cho 202 | Form một cột, nút chính rộng trên mobile |
| `/reset-password` · đề xuất | Người giữ token PasswordReset | Đặt mật khẩu mới và đăng nhập lại | Tiêu đề → mật khẩu mới → trạng thái cập nhật | Đặt mật khẩu, mở login hoặc yêu cầu link mới | 12–128 ký tự, token còn hạn và chưa dùng, không render token | B/P/E/S, lỗi token chung, S dẫn tới login sau 204 | Form một cột, vẫn hỗ trợ autofill và paste |

### Admin và tổng quan

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/hub` | A/M/L/O/F, dashboard.read | Ưu tiên việc theo vai trò | Kỳ → KPI → việc cần xử lý từ section được cấp; A chỉ số danh tính | Đổi kỳ, mở danh sách hoặc report có cùng scope | Bộ lọc theo phiên bản, V2 cần cặp ngày nếu truyền, drill-down chỉ khi có quyền | L/N/E/B theo section, hiển thị 0 riêng, nội dung thành công hiện kỳ và đơn vị | KPI một cột ở màn hẹp, bảng nguồn thay biểu đồ khó đọc |
| `/hub/admin/users` · đề xuất | A, identity.admin | Quản lý tài khoản và vai trò | Tìm/lọc → tài khoản → drawer mời hoặc sửa | Mời, đổi role, khóa tài khoản; link gửi qua kênh đã duyệt | Email unique, role hợp lệ, chặn Admin active cuối hoặc tự nâng quyền | L/N/E/B, P/X/S khi sửa, lỗi LAST_ADMIN nêu trạng thái an toàn | Card giữ tên, vai trò, trạng thái; form chiếm toàn màn hẹp |
| `/hub/admin/audit` · đề xuất | A, audit.read | Tra cứu hành động đã ghi | Bộ lọc → danh sách → chi tiết đã lược | Lọc actor, action, loại/ID đối tượng, khoảng ngày; tra request ID ở hàng được cấp | Khoảng ngày hợp lệ, chỉ trường trong AuditDto, không sửa | L/N/E/B, chi tiết rỗng khi summary đã lược | Bảng thành card thời điểm, action và đối tượng |

### Tuyển sinh

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/hub/leads` | M/O, lead.read | Xem hàng đợi theo scope | Bộ lọc → bảng LeadSummaryDto → link chi tiết | Lọc q, trạng thái, owner, chương trình, nguồn, kỳ; mở hồ sơ | O chỉ thấy Lead được giao và dữ liệu được policy cấp, lọc không mở rộng scope | L/N/E/B, N phân biệt chưa có Lead và lọc không khớp | Card giữ tên, trạng thái và người phụ trách |
| `/hub/leads/[id]` | M/O, lead.read, thao tác ghi theo lead.manage hoặc admission.convert | Xử lý Lead và theo dõi khả năng chuyển đổi | Trạng thái → liên hệ nếu được cấp → lịch hẹn tiếp theo → timeline → thao tác | Phân công theo policy, sửa hồ sơ, ghi tư vấn, đóng, mở đặt thử. B3 hiển thị lý do chờ cho người có quyền chuyển đổi. | Note tối đa 2.000 ký tự, lý do đóng 1–240. Chặn chuyển trạng thái sai, kiểm outcome và scope. | L/N/E/B, P/X/S khi lưu. Chỉ hiện kết quả Enrollment và điều hướng xếp lớp khi chuyển đổi thật sau B4/B5. | Mobile trang riêng, hành động đặt sau trạng thái |
| `/hub/trials` | M/L/O, trial.read; đặt thử M/O có trial.manage | Xem và đặt lịch thử | Bộ lọc ngày, giáo viên, trạng thái → danh sách → form đặt thử | Đặt thử từ Lead hợp lệ khi có quyền, mở chi tiết, lọc lịch | Ngày/giờ đúng, ends sau starts, kiểm trùng trên server, L chỉ đọc | L/N/E/B, P/X/S khi tạo, giữ khung giờ khi SCHEDULE_CONFLICT | Agenda và bộ lọc drawer trên mobile |
| `/hub/trials/[id]` | M/L/O, trial.read; ghi M/O có trial.manage | Ghi kết quả hoặc đổi buổi | Trạng thái và thời gian → thông tin trong scope → công cụ chỉnh | Đổi lịch, hoàn tất, ghi vắng hoặc hủy theo quyền | Version hiện hành, reschedule cần cặp giờ, complete cần outcome tối đa 2.000 ký tự | L/E/B, N khi chưa có kết quả, P/X/S khi lưu, tải lại khi version cũ | Trang chi tiết một cột, form hiện theo thao tác |

### Danh bạ

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/hub/students` | M/L/O, student.read | Tìm hồ sơ trong phạm vi | Lọc → bảng từ StudentDto → link chi tiết | Tìm tên, lọc trạng thái, mở hồ sơ | L chỉ projection học thuật, tìm kiếm trong scope | L/N/E/B | Card tên và trạng thái |
| `/hub/students/[id]` | M/L/O, student.read; M/O ghi theo quyền | Chăm sóc hồ sơ học viên và tra ghi danh | Hồ sơ → ghi danh → Guardian nếu projection cho phép | Sửa hồ sơ; liên kết/kết thúc quan hệ khi có cả student.manage và guardian.manage | Ngày sinh hợp lệ, kiểm tra cả hai hồ sơ và trùng quan hệ, archive theo policy | L/N/E/B, P/X/S khi sửa, phân biệt thiếu quyền với danh sách trống | Các mục xếp dọc, form liên kết toàn màn |
| `/hub/parents` | M/O, guardian.read | Tìm người giám hộ theo scope | Lọc → danh sách tên, trạng thái và contact được cấp → chi tiết | Tìm và mở hồ sơ | Tìm theo contact chỉ khi có quyền trường | L/N/E/B | Card tên/trạng thái, contact tùy quyền |
| `/hub/parents/[id]` | M/O, guardian.read; sửa theo guardian.manage | Kiểm tra và cập nhật liên hệ | Hồ sơ → contact → học viên liên kết nếu projection cho phép | Sửa tên/email/phone/trạng thái, mở học viên được cấp | Email/phone hợp lệ, archive kiểm tra liên kết active | L/N/E/B, P/X/S khi lưu, N khi không có quan hệ được trả hợp lệ | Trang một cột, form inline ở màn rộng |
| `/hub/teachers` | M/L/O, teacher.read; tạo M/L có teacher.manage | Tra giáo viên và tạo hồ sơ | Lọc → danh sách TeacherDto → form tạo hoặc chi tiết | Tìm/chọn, tạo hồ sơ theo quyền, O chỉ xem thông tin đặt lịch | Tên 1–160 ký tự, user_id tùy chọn chỉ dùng khi đã có tài khoản teacher hợp lệ | L/N/E/B, P/X/S khi tạo | Card tên/trạng thái, form toàn màn hẹp |
| `/hub/teachers/[id]` | M/L/O, teacher.read; sửa M/L có teacher.manage | Quản lý hồ sơ và lịch rảnh | Tên/trạng thái → hồ sơ → cửa sổ hiệu lực khi được cấp | Sửa tên/trạng thái, xem/đổi lịch rảnh theo quyền và phạm vi duyệt | IANA timezone, weekday 1–7 và khoảng phút hợp lệ, tối đa 50, chặn chồng; xử lý buổi tương lai khi archive | L/N/E/B, P/X/S khi sửa, N riêng cho lịch rảnh chưa có | Danh sách cửa sổ thay grid ở màn nhỏ |
| `/hub/catalog` | M/L, catalog.read và catalog.manage cho ghi | Quản lý Program và Level | Tab Chương trình/Trình độ → danh sách → form | Tạo/sửa, retire hoặc công bố Program active | Code/slug unique, Level đúng Program, position nguyên không âm, nội dung cần duyệt trước công bố | L/N/E/B theo tab, P/X/S khi lưu | Tabs cuộn có nhãn, form một cột |

### Học vụ

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/hub/enrollments` | M/L/O, enrollment.read; xếp theo enrollment.place | Theo dõi ghi danh và tiếp tục xếp lớp | Bộ lọc → hàng Enrollment → drawer chọn Class/ngày hiệu lực | Mở từ kết quả convert, xếp hoặc chuyển lớp theo quyền | Class đúng Program, khoảng hiệu lực, sức chứa và roster lịch sử trên server | L/N/E/B, P/X/S khi xếp, lỗi đầy lớp giữ Enrollment đã tạo | Card ghi danh, chọn lớp trên trang toàn màn |
| `/hub/classes` | M/L/O, class.read; tạo M/L có class.manage | Tìm và tạo lớp theo chương trình | Lọc → danh sách → form tạo | Tìm tên, lọc Program/state, tạo lớp, mở chi tiết | Capacity nguyên dương, Level cùng Program và active nếu có | L/N/E/B, P/X/S khi tạo | Card giữ tên, Program, capacity |
| `/hub/classes/[id]` | M/L/O, class.read; thao tác theo class.manage, enrollment.place hoặc schedule.manage | Điều hành lớp và roster | Lớp → roster trong scope → ghi danh, phân công và lịch theo quyền | M/L sửa lớp và phân công, M/L/O xếp lớp hợp lệ, M/L mở lịch lọc theo lớp | Capacity kiểm trên roster, Teacher active, ngày hiệu lực; buổi đã tạo giữ teacher snapshot | L/N/E/B, P/X/S khi ghi, giữ form nếu CAPACITY_CONFLICT | Tabs hoặc mục xếp dọc, roster tên và thông tin cần thiết |
| `/hub/schedule` | M/L, schedule.read; tạo theo schedule.manage | Xem lịch lớp và tạo buổi | Thanh ngày/lọc → tuần hoặc agenda → form tạo | Lọc lớp, giáo viên và incomplete, tạo một buổi hoặc chuỗi, mở chi tiết | Query days 1–31, weeks 1–12, thời lượng dương, dùng giờ VN theo v1, kiểm tra trùng lịch | L/N/E/B, P/X/S khi tạo, giữ thời gian khi xung đột | Agenda mặc định màn nhỏ, tuần ở màn rộng |
| `/hub/schedule/[id]` | M/L, schedule.read; ghi theo schedule.manage, attendance.write, lesson_note.write | Kiểm tra buổi và xử lý thay đổi | Giờ/trạng thái → roster → ghi chú → lịch sử nếu có quyền | Đổi giờ/hủy/dạy thay một buổi, tạo học bù, điểm danh, ghi chú, tra lịch sử | Version và reason theo action, roster đúng ngày, enum chuyên cần, chặn ghi buổi hủy, note tối đa 8.000 ký tự | L/N/E/B, P/X/S từng thao tác, tải lại mới trước khi ghi lại | Roster dạng dòng chạm lớn, nút lưu dễ tiếp cận |

### Tài chính và báo cáo

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/hub/tuition-plans` | M/F, tuition_plan.manage | Tra và quản lý giá theo hiệu lực | Bộ lọc → bảng plan → form thêm hoặc kết thúc hiệu lực | Tạo và kết thúc bảng phí theo Program và currency | Decimal dương, VND nguyên, USD tối đa hai số lẻ, chặn chồng phạm vi theo server | L/N/E/B, P/X/S khi lưu | Card theo giá/đơn vị/thời gian, form một cột |
| `/hub/invoices` | M/F, invoice.read; tạo theo invoice.manage | Tra hóa đơn và lập nháp | Lọc theo hợp đồng đang dùng → danh sách → form tạo | Tìm và mở chứng từ, chọn Enrollment theo projection để lập nháp | Kỳ YYYY-MM, một Invoice mỗi Enrollment/kỳ. V2 lấy giá từ bảng phí hiệu lực | L/N/E/B, P/X/S khi tạo, không gộp tiền tệ | Card giữ số tiền, kỳ và trạng thái |
| `/hub/invoices/[id]` | M/F, invoice.read, phát hành theo invoice.manage, duyệt giảm giá theo invoice.discount.approve | Xác minh chứng từ và công nợ | Kỳ/số dư → dòng hóa đơn V2 → thông tin thu được cấp | Manager duyệt giảm giá trên nháp nếu cần. Người có quyền phát hành dùng dialog xác nhận và mở khoản thu trong scope | Trạng thái hợp lệ, dùng key khi hợp đồng V2 yêu cầu | L/N/E/B, P/X/S khi phát hành, N khi chưa có khoản thu | Tóm tắt trên cùng, dòng phí dưới và CTA không che focus |
| `/hub/payments` | M/F, payment.read, ghi theo payment.record | Xem và ghi nhận khoản thu thủ công | Lọc → khoản thu → form ghi nhận, link chi tiết | Ghi nhận qua V2 và mở chi tiết để xác nhận theo quyền | Ngày nhận không tương lai, transfer cần reference, amount đúng currency, giữ key khi retry | L/N/E/B, P/X/S khi ghi, phân biệt recorded với confirmed | Card ghi ngày, phương thức, số tiền và trạng thái |
| `/hub/payments/[id]` | M/F, payment.read; V2 cần cutover, ghi theo payment.confirm và payment.allocate | Xác nhận và phân bổ theo từng bước | Khoản thu → trạng thái/phần chưa phân bổ → lựa chọn hóa đơn trong scope và cùng currency | Xác nhận khi recorded, phân bổ khoản confirmed, đọc lại tổng và hàng nhập trong dialog | Tối đa 100 dòng, Invoice issued, không trùng Invoice, không vượt số dư hai phía, đúng currency | L/N/E/B, P/X/S khi ghi, cập nhật số dư sau commit, lỗi giữ draft | Tóm tắt cố định trong trang, nhập từng dòng dạng card |
| `/hub/reports` | M/L/O/F, report.read theo lĩnh vực | Đối chiếu tổng hợp với hàng nguồn | Kỳ → section được quyền → KPI/bảng nguồn | Chọn khoảng và lọc, drill-down theo scope, phân trang rows | V2 from/to tối đa 366 ngày, section hợp lệ, source/class_id/currency tùy phạm vi | L/N/E/B, 0 có nhãn riêng, nhãn lỗi khác ngoài quyền | Bảng chuyển card ở mobile, biểu đồ có dữ liệu thay thế |

### Teacher

| Route | Người dùng, quyền | Mục tiêu | Thứ tự nội dung và dữ liệu | Hành động | Validation | Trạng thái | Responsive |
|---|---|---|---|---|---|---|---|
| `/teacher` | T, dashboard.read | Xem việc dạy được giao | Buổi sắp tới → lịch, lớp, học thử → liên kết buổi | Mở agenda hoặc buổi được giao | Chỉ section teacher, dữ liệu theo actor và phân công | L/N/E/B, N gợi ý quay lại lịch khi chưa có buổi | Một cột, buổi kế tiếp trước các nhóm khác |
| `/teacher/profile` và `/teacher/profile/[id]` | T, teacher.read và teacher.availability.read trong scope cá nhân | Xem hồ sơ của mình và lịch rảnh có hiệu lực | Tên/trạng thái → thông tin hồ sơ → danh sách khoảng rảnh | Mở hồ sơ và xem lịch rảnh | Chỉ hồ sơ khớp tài khoản đang đăng nhập. Quyền sửa hồ sơ/lịch thuộc role có teacher.manage | L/N/E/B, N riêng khi chưa có lịch rảnh | Hồ sơ và khoảng giờ trình bày một cột |
| `/teacher/classes` | T, class.read trong scope | Tìm lớp đang được phân công | Danh sách lớp được cấp → chi tiết | Mở lớp, lọc theo hợp đồng | Chỉ lớp có phân công hiệu lực; dạy thay đi qua buổi | L/N/E/B | Card theo tên lớp, hành động một chạm |
| `/teacher/classes/[id]` | T, class.read trong scope | Đọc roster tối giản và buổi được cấp | Lớp → roster được cấp → lịch buổi của mình | Mở chi tiết buổi, tìm roster trong projection | Scope lớp ngày hiện tại, chỉ trường roster cho phép, không nới scope buổi theo lớp | L/N/E/B; URL ngoài scope trả trạng thái chung | Roster một cột, liên kết buổi theo agenda |
| `/teacher/schedule` | T, schedule.read trong scope | Xem lịch cá nhân và tìm buổi cần thao tác | Ngày → agenda → chi tiết buổi | Đổi ngày và mở buổi được giao hoặc dạy thay hợp lệ | Cửa sổ 1–31 ngày và scope theo ClassSession.teacher_id | L/N/E/B | Agenda mặc định, bộ lọc dưới dạng drawer |
| `/teacher/schedule/[id]` | T, schedule.read; ghi theo attendance.write và lesson_note.write | Điểm danh và ghi chú trong ca được giao | Thời gian → roster/trạng thái chưa nhập → ghi chú → nút lưu | Lưu điểm danh hoặc ghi chú, tải trạng thái mới để so khi xung đột | Scope theo teacher buổi, cửa sổ sửa, version, roster, enum và khóa buổi hủy | L/N/E/B, P/X/S; giữ draft trong tab khi phù hợp, xóa khi mất quyền | Điều khiển chạm 44 px, tóm tắt lỗi và nút lưu rõ |
| `/teacher/trials` | T, trial.read trong scope | Biết các buổi thử đã được giao | Bộ lọc ngày → agenda → chi tiết đọc | Đổi ngày, xem buổi được giao | Phạm vi Teacher lấy từ phiên, lọc không nới scope | L/N/E/B | Agenda một cột |
| `/teacher/trials/[id]` | T, trial.read trong scope | Chuẩn bị buổi thử qua thông tin tối thiểu | Ngày giờ → trạng thái → ghi nhận được cấp nếu có | Đọc và về lịch thử | Chỉ Teacher được giao; chỉ trường TrialDto đã lược và không có CRM link | L/E/B, N khi chưa có thông tin bổ sung | Chi tiết một cột theo thứ tự giờ và trạng thái |

## Nghiệm thu và điểm cần xác nhận

- Kiểm tra bàn phím, thứ tự focus, labels, screen reader, zoom/reflow, reduced motion, đích chạm và cặp màu chữ/nền trước khi chốt token. Mục tiêu WCAG 2.2 AA, log kết quả khi có UI. [Kế hoạch kiểm thử](08_TEST_PLAN.md)
- Duyệt nội dung Brand Strategy, logo, ảnh, hai bản dịch, Program công khai và consent. Khóa CTA gửi form khi API báo chưa nhận đăng ký hoặc không có version hợp lệ. Xác minh URL legacy và shell trên checkout.
- Kiểm tra prototype sau khi có dữ liệu: public nhận đúng mã duy nhất, O chỉ thấy Lead được giao, T không thấy contact Guardian hay tài chính, A không thấy workspace nghiệp vụ, F chỉ thấy danh mục và projection được cấp.
- Đối chiếu các mục thiết kế còn mở trước phát hành. B6 dùng bảng phí theo Program. Override theo Class chưa triển khai. Phê duyệt nội dung, consent và KPI còn chờ nguồn. [Sitemap](06_SITEMAP_USER_FLOWS.md)

## Đề xuất hệ thống thiết kế đích

### Triết lý thiết kế

- **Ưu tiên công việc tiếp theo.** Mở đầu dashboard bằng việc cần xử lý hoặc buổi sắp tới. Áp dụng cách nhóm theo ngày, chuyển từ danh sách sang chi tiết và quay lại đúng vị trí lấy cảm hứng từ các ứng dụng năng suất như TickTick.
- **Phân cấp bằng chữ, khoảng trắng và đường phân cách.** Dùng nhịp dọc ổn định và mật độ thông tin vừa phải theo hướng Modern Minimalist SaaS. Tham chiếu Linear ở cách ưu tiên tiêu đề, công cụ và vùng nội dung. Hoper dùng bố cục, icon, màu và nội dung riêng.
- **Nhận diện Hoper English.** Dùng xanh thương hiệu cho CTA và lựa chọn hiện tại. Dùng vàng ở điểm nhấn công khai theo token A3. Màu trạng thái có nhãn chữ, còn số liệu tài chính luôn có đơn vị.
- **Hiện thao tác đúng lúc.** Mỗi vùng có một CTA chính theo trạng thái. Dùng thao tác phụ cho hành động ít gặp. Quyền và dữ liệu hiển thị lấy theo actor, grant, phạm vi hồ sơ và projection của API.

### Typography, spacing và grid

Bảng [token A3](#hệ-token-và-nhận-diện) là cơ sở cho bảng màu semantic. Với Hub, ưu tiên Inter có hỗ trợ tiếng Việt sau khi duyệt và dùng `system-ui, sans-serif` khi font chưa tải. Số, giờ và tiền dùng `tabular-nums`. Dùng chữ thường theo câu cho nhãn tiếng Việt, cho phép tên dài xuống dòng.

| Vai trò chữ | Cỡ / line height | Weight | Vị trí |
|---|---|---:|---|
| Page title | 24 / 32 px | 600 | Một H1 trong main |
| Section title | 18 / 26 px | 600 | Nhóm nội dung, card lớn |
| Card title | 16 / 24 px | 600 | Card thao tác, hồ sơ dạng card |
| Body / table | 14 / 20 px | 400 | Nội dung, mô tả, ô bảng |
| Label / action | 14 / 20 px | 500 | Form, điều hướng, nút |
| Metadata | 12 / 16 px | 400 | Kỳ, giờ, chú thích phụ |
| KPI | 28 / 36 px | 600 | Số liệu, kèm nhãn và đơn vị |

Dùng thang 4, 8, 12, 16, 24, 32, 48 px. Khoảng 8 px giữa label và control, 16 px giữa field, 16–24 px trong card, 24–32 px giữa section. Viền 1 px, radius 6 px cho control, 8 px cho panel và 16 px cho card public. Shadow nhẹ dành cho overlay. Header và nội dung dùng chung lề.

| Viewport | Grid trong main | Shell và hành vi |
|---|---|---|
| 320–639 px | 1 cột, padding 16 px, gap 16 px | Menu trong Sheet. Bảng chuyển card giữ dữ liệu và hành động theo quyền. Agenda thay lưới lịch. Form chi tiết là trang riêng, control chính cao tối thiểu 44 px. |
| 640–1023 px | 6 cột, padding 20–24 px, gap 16 px | Rail 56 px nếu nội dung còn đủ chỗ, có tên truy cập cho icon. Form trong một vùng chính. |
| 1024–1279 px | 12 cột, padding 24 px, gap 24 px | Sidebar 232 px, topbar 56 px. Trang chi tiết độc lập. Giữ agenda bên cạnh lựa chọn lịch tuần. |
| Từ 1280 px | 12 cột, padding 24–32 px, gap 24 px | Cho phép list/detail nếu còn ít nhất 560 px cho list và 360–480 px cho detail sau khi tính padding/gap. Khi thiếu chỗ, dùng trang chi tiết độc lập. |

Grid 6/12 cột áp dụng cho các khối như KPI, hàng đợi và tóm tắt. Bảng nghiệp vụ dùng cột theo dữ liệu và có vùng cuộn ngang có nhãn nếu cần so sánh. Desktop dùng control 40 px. Topbar và vùng thao tác cố định cần chừa chỗ để focus luôn nhìn thấy được.

### Sidebar, topbar và điều hướng chi tiết

| Khu vực | Thứ tự và hành vi |
|---|---|
| Sidebar Hub | Logo Hoper Hub → Tổng quan → Tuyển sinh (Hồ sơ tuyển sinh, Lịch học thử) → Danh bạ (Học viên, Người giám hộ, Giáo viên) → Học vụ (Chương trình và trình độ, Ghi danh, Lớp, Lịch) → Tài chính (Bảng học phí, Hóa đơn, Khoản thu) → Báo cáo. Bỏ nhóm rỗng sau khi áp quyền. |
| Sidebar Admin | Tổng quan và nhóm Quản trị. Tài khoản và Audit chỉ xuất hiện khi UI tương ứng có sẵn và actor có quyền. |
| Điều hướng Teacher | Tổng quan, Lịch dạy, Lớp của tôi, Lịch học thử. Hồ sơ cá nhân trong menu tài khoản. Mobile giữ các lối vào nghiệp vụ dưới topbar bằng liên kết có nhãn. |
| Topbar | Nút mở menu trên mobile, breadcrumb trên desktop, tên/trạng thái tài khoản và thao tác Đăng xuất. Header trong main chứa H1, tóm tắt nghiệp vụ và CTA. Tìm kiếm nằm trong toolbar của module có hợp đồng tìm kiếm. |
| Lựa chọn hiện tại | Link đang mở dùng `aria-current="page"`. Nhóm cha có thể mở rộng và dùng `aria-expanded` cho nút điều khiển. Sidebar thu gọn giữ tên truy cập và tooltip cho cả hover lẫn focus. |

```text
Desktop
┌──────────── Sidebar ────────────┬──────────── Topbar / Breadcrumb / Tài khoản ─────────────┐
│ Tổng quan, nhóm theo quyền      │ Tiêu đề trang                                             │
│ Điều hướng hiện tại             │ Bộ lọc                                   CTA chính       │
│                                 │ Danh sách / Agenda             │ Chi tiết khi đủ chỗ     │
└─────────────────────────────────┴─────────────────────────────────┴─────────────────────────┘

Mobile
[Mở menu]  [Tên khu vực]  [Tài khoản]
[Tiêu đề]  [Bộ lọc]      [CTA]
[Card hoặc Agenda theo ngày] → [Trang chi tiết]
```

Chi tiết có URL mở trực tiếp. Back/Forward khôi phục lựa chọn, trang và cuộn khi projection còn hợp lệ. Chỉ đưa bộ lọc an toàn vào URL. Giữ nội dung tìm theo tên, email, điện thoại, ghi chú và draft nhạy cảm trong bộ nhớ tab. Khi session hoặc quyền đổi, đóng panel và xóa projection, draft và vị trí liên quan. Sheet modal giữ focus trong panel, hỗ trợ Esc và trả focus về nút mở. Panel cạnh danh sách dùng landmark riêng và đưa focus tới tiêu đề khi người dùng mở.

### Interaction và phản hồi

| Tình huống | Hành vi người dùng nhìn thấy |
|---|---|
| Lần tải đầu | Giữ shell và skeleton theo bố cục. Dùng `aria-busy` trên vùng dữ liệu. Thông báo “Đang tải…” một lần, sau đó cập nhật khi có kết quả. |
| Đổi bộ lọc | Hủy yêu cầu cũ, đưa về trang đầu. Giữ hàng đang hiển thị nếu scope còn hợp lệ và đánh dấu vùng đang cập nhật. Khi xong, thông báo số kết quả theo API. |
| Rỗng và bằng 0 | “Chưa có hồ sơ” kèm CTA nếu actor có quyền. “Không tìm thấy kết quả” kèm “Xóa bộ lọc”. KPI bằng 0 vẫn hiện `0` và đơn vị. Giá trị null có nhãn theo nghĩa nghiệp vụ như “Chưa đủ dữ liệu”. |
| Validation | Kiểm trường bắt buộc, định dạng và giới hạn theo API. Với nhiều lỗi, focus vào error summary có link đến từng trường. Giữ draft, hiển thị lỗi cạnh trường và nối bằng `aria-describedby`. |
| Xác nhận và đang lưu | Trước hành động có hệ quả, hiện đối tượng, trạng thái hoặc số tiền bị ảnh hưởng. Sau khi gửi, đổi nhãn nút, khóa gửi trùng và giữ nội dung đang nhập. |
| Mất quyền hoặc phiên | 401 đưa về đăng nhập theo return path an toàn. 403/404 hiển thị thông báo chung theo policy và liên kết về khu vực còn quyền. Xóa dữ liệu riêng tư đã hiển thị. |
| Xung đột hoặc mất kết nối | 409 hiển thị nguyên nhân được phép và lựa chọn tải lại. Với bản ghi có version, cho so giá trị mới với draft trong bộ nhớ nếu còn quyền. 429 nêu thời điểm thử lại khi có. Lỗi mạng hoặc 5xx có “Thử lại” và request ID nếu API trả. Với write thiếu phản hồi, đối chiếu trạng thái và retry theo hợp đồng idempotency/version. |
| Thành công | Sau xác nhận từ API, làm mới đúng vùng dữ liệu, đưa focus về vị trí hợp lý và thông báo “Đã lưu…” bằng live region. Kết quả cần dùng tiếp như mã tiếp nhận, trạng thái chứng từ hoặc lớp mới được hiển thị trong trang. |

### Accessibility

- Mục tiêu WCAG 2.2 AA. Kiểm tương phản chữ thường tối thiểu 4,5:1, chữ lớn tối thiểu 3:1 và ranh giới hoặc trạng thái điều khiển cần nhận biết tối thiểu 3:1. Kiểm cả selected, disabled, hover và focus trong ngữ cảnh thực. Vòng focus của Hoper dùng 2 px, offset 2 px. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Có skip link, landmark, heading theo thứ tự, một H1 và label cho trường. Dùng link để điều hướng, button để thao tác, tên truy cập cho icon-only. Bảng có header theo cột/hàng. Trạng thái, lịch và biểu đồ có nhãn chữ. Chart có bảng hoặc dữ liệu thay thế tương đương.
- Dùng Tab, Shift+Tab, Enter, Space và Esc theo control. Giữ thứ tự focus theo trình tự công việc. Kiểm modal mở/đóng, menu, bộ lọc, phân trang, calendar agenda, attendance và lỗi form bằng bàn phím. Đọc được nút, nhãn, giá trị, lỗi và thông báo lưu bằng screen reader.
- Kiểm reflow ở 320 CSS px, zoom chữ 200%, nội dung vi/en và các mốc 390, 768, 1024, 1440 px. Vùng chạm chính 44 px là mục tiêu thiết kế của Hoper. Kiểm `prefers-reduced-motion`, chuyển tiếp tối đa 150 ms nếu dùng và vô hiệu hóa chuyển động phụ khi người dùng yêu cầu.

### Token Tailwind CSS và mapping shadcn/ui

Đề xuất dùng CSS custom properties làm nguồn chung. Với Tailwind CSS v4, khai báo alias utility bằng `@theme inline` khi ánh xạ từ biến runtime. Bảng dùng tên utility làm ví dụ. Giá trị thương hiệu theo A3 và chờ nghiệm thu trên component thật. [Tailwind CSS Theme Variables](https://tailwindcss.com/docs/theme) · [shadcn/ui Theming](https://ui.shadcn.com/docs/theming)

| Công dụng | Biến semantic đề xuất | Utility ví dụ / giá trị |
|---|---|---|
| Nền và chữ | `--background`, `--foreground`, `--card`, `--card-foreground`, `--muted-foreground` | `bg-background` #F7F8FA, `text-foreground` #242424, `bg-card` #FFFFFF, text card theo foreground, `text-muted-foreground` #60646C |
| Hoper và lựa chọn | `--primary`, `--primary-foreground`, `--brand-ink`, `--brand-accent`, `--accent`, `--accent-foreground` | `bg-primary` #0666D9, chữ #FFFFFF, brand ink #162A55, brand accent #F9CD23, `bg-accent` #EAF2FF và chữ #162A55 |
| Viền và focus | `--border`, `--input`, `--ring` | `border-border` #E5E7EB, `border-input` #858B96, `ring-ring` #064EAE |
| Trạng thái | `--success` / `--success-surface`, `--warning` / `--warning-surface`, `--danger` / `--danger-surface`, `--info` / `--info-surface` | Lần lượt #165736/#E8F5EE, #674600/#FFF3CD, #88243B/#FCECEE, #162A55/#EAF2FF. `--destructive` ánh xạ màu danger, dùng chữ trắng trên nút đặc. |
| Font, cỡ và khoảng cách | `--font-sans`, `--text-body`, `--text-body--line-height`, `--spacing`, `--radius-control`, `--radius-panel` | `font-sans`, `text-body` 14/20 px ở mốc 16 px, `gap-4` với spacing 4 px, `rounded-control` 6 px, `rounded-panel` 8 px. Dùng rem cho cỡ chữ và điều chỉnh theo thiết lập người dùng. |

Các mặt nền phụ của menu/overlay dùng cùng bộ token surface và foreground. Mapping component dưới đây dùng để đánh giá khả năng tái sử dụng. Hành vi nghiệp vụ lấy từ component hiện có và hợp đồng API. [Danh mục component shadcn/ui](https://ui.shadcn.com/docs/components)

| Component Hoper | Mapping đề xuất | Trách nhiệm riêng của Hoper |
|---|---|---|
| AppShell, Sidebar, Topbar, PageHeader | Sidebar, Breadcrumb, Dropdown Menu, Sheet, Button, Separator | Grants theo actor, route active, skip link, logout, header một H1 |
| FormField, ErrorSummary, RecordPicker | Field, Label, Input, Textarea, Select, Combobox, Alert | Ánh xạ lỗi DTO, lookup bất đồng bộ theo scope, pending và focus |
| FilterBar, DataTable, DataCard | Input, Select, Badge, Table, Pagination, Card | Filter/sort/phân trang phía server theo hợp đồng, card mobile cùng projection |
| DetailPanel, ConfirmDialog, SectionNav | Sheet hoặc vùng detail trong layout, Alert Dialog, Dialog, Tabs | URL chi tiết, dirty draft, focus, phân biệt tab nội trang với điều hướng route/link |
| StatusBadge, FeedbackState | Badge, Alert, Skeleton, Spinner, Empty, Toast/ live region | Nhãn trạng thái nghiệp vụ, retry, request ID, cùng một thông báo cho screen reader |
| CalendarWorkspace, AttendanceEditor | Calendar hoặc Date Picker để chọn ngày, Button, Radio Group/Select, Table | Grid tuần và agenda của Hoper, giờ VN, roster/version, thao tác không cần kéo-thả |
| KpiCard, ChartPanel, ActivityTimeline | Card, Chart, Table, Separator | Đơn vị và mốc chốt, dữ liệu thay thế cho chart, timeline theo audit/projection |

## Đề xuất đặc tả và nghiệm thu 14 màn hình

Thứ tự trong các dòng **Bố cục** là thứ tự đọc. Các màn hình dùng chung quy tắc loading, empty, error, success và quyền bên trên. Quy ước vai trò theo [RBAC](07_AUTH_RBAC_SECURITY.md). Tiêu chí dưới đây dùng cho review thiết kế và kiểm thử khi triển khai, với fixture local giả lập. [Luồng P0](06_SITEMAP_USER_FLOWS.md#hành-trình-p0-xuyên-suốt) · [Kế hoạch kiểm thử](08_TEST_PLAN.md)

### 1. Admin Dashboard

- **Bố cục** · `/hub` với actor A. Header “Quản trị hệ thống” → KPI tài khoản đang hoạt động, bị khóa → liên kết Tài khoản và Audit khi có màn hình. Desktop đặt hai KPI cạnh nhau, mobile xếp dọc. KPI lấy từ section identity của Dashboard V2.
- **Thao tác và quyền** · A có `dashboard.read` cho identity, `identity.admin` và `audit.read` cho các lối vào tương ứng. Manager dùng cùng URL nhưng nhận dashboard nghiệp vụ riêng, ưu tiên hàng đợi Lead, lịch và công nợ theo phạm vi. Các role L/O/F xem section nghiệp vụ được cấp.
- **Validation và tương tác** · Kiểm section và hành động theo API. Identity hiển thị snapshot, không cần lọc kỳ. Khi mở Tài khoản/Audit trong thiết kế đích, kiểm email và role hợp lệ, bảo vệ Admin active cuối, xác nhận đối tượng trước khi khóa. Bảng audit hiển thị projection chỉ đọc.
- **Nghiệm thu** · A chỉ thấy KPI identity và lối vào có thật, kể cả khi nhập URL báo cáo nghiệp vụ trực tiếp. M thấy section nghiệp vụ được cấp. Snapshot có đúng nhãn và hiển thị `0` khi không có tài khoản thuộc trạng thái đó.

### 2. CRM & Leads

- **Bố cục** · `/hub/leads` và `/hub/leads/[id]`. FilterBar → bảng mã, người liên hệ, chương trình, trạng thái, owner và lịch hẹn nếu được cấp → chi tiết với tóm tắt, CTA và timeline. Dùng panel cạnh bảng khi đủ chỗ, mobile mở card thành trang cùng URL.
- **Thao tác và quyền** · M/O đọc và xử lý trong scope. O chỉ thấy Lead được giao, M có `lead.assign`. CTA theo quyền và trạng thái gồm tạo Lead nội bộ, ghi tư vấn, đặt lịch thử, đóng hoặc chuyển sang ghi danh. Timeline hiển thị lịch sử do API trả.
- **Validation và tương tác** · Tên, kênh liên hệ và chương trình kiểm theo DTO. Ghi chú tối đa 2.000 ký tự, lý do đóng 1–240 ký tự. Khi chuyển đổi, kiểm kết quả trial, người liên quan, lớp cùng Program và sức chứa theo server. Nếu lớp đầy, giữ lựa chọn và cho chọn lại. Thành công mới hiển thị Enrollment/lớp được API xác nhận.
- **Nghiệm thu** · O mở Lead ngoài scope nhận trạng thái chung và danh sách giữ đúng tổng trong scope. M phân công được và timeline cập nhật. Ca lớp đầy giữ Lead ở trạng thái trước chuyển đổi. Quay lại danh sách khôi phục bộ lọc và vị trí.

### 3. Trial Management

- **Bố cục** · `/hub/trials`, `/hub/trials/[id]` và nhánh `/teacher/trials`. Bộ lọc ngày, trạng thái, giáo viên nếu được cấp → agenda → chi tiết giờ VN, giáo viên, trạng thái, kết quả. Mobile hiển thị agenda một cột và bộ lọc trong Sheet.
- **Thao tác và quyền** · M/O có `trial.manage` theo scope để đặt từ Lead hợp lệ, đổi lịch, hoàn tất, ghi vắng hoặc hủy. L đọc theo `trial.read`. T xem buổi được giao và projection rút gọn. Hiện link Lead khi người xem có scope Lead.
- **Validation và tương tác** · Chọn Teacher hợp lệ, giờ kết thúc sau giờ bắt đầu. Đổi lịch kiểm version và cả cặp giờ. Hoàn tất cần outcome theo giới hạn 2.000 ký tự. Khi trùng lịch, giữ giờ vừa nhập và hiển thị thông tin xung đột được phép. Khi hủy, hiện buổi và hệ quả cần xác nhận.
- **Nghiệm thu** · Đặt trùng lịch giữ draft và chỉ rõ cần chọn lại giờ. L/T mở được đúng projection đọc, không thấy CTA ghi. Buổi hoàn tất làm mới kết quả và trạng thái Lead được cấp.

### 4. Students

- **Bố cục** · `/hub/students`. Header và CTA “Tạo học viên” khi có quyền → tìm tên, lọc trạng thái → bảng tên, trạng thái, trình độ nếu được trả và phân trang. Mobile dùng card có tên và trạng thái, mở chi tiết bằng link.
- **Thao tác và quyền** · M/O đọc và tạo theo `student.read` và `student.manage` trong scope. L xem projection học thuật. T truy cập roster từ lớp hoặc buổi được giao.
- **Validation và tương tác** · Tên từ 1–160 ký tự, ngày sinh tùy chọn hợp lệ, trình độ lấy từ danh mục được cấp. Tìm kiếm trong scope, đổi lọc về trang đầu. Khi tạo thành công, cập nhật danh sách và đưa tới hồ sơ vừa tạo nếu có quyền.
- **Nghiệm thu** · Nhập ngày sai giữ bản nháp và focus đến lỗi. L chỉ thấy trường học thuật và không có CTA tạo. Trạng thái chưa có học viên phân biệt với lọc không khớp.

### 5. Student Details

- **Bố cục** · `/hub/students/[id]`. Tên và trạng thái → hồ sơ → ghi danh → người giám hộ theo projection. Desktop có thể đặt tóm tắt cạnh nhóm nội dung. Mobile xếp dọc và form quan hệ chiếm toàn màn.
- **Thao tác và quyền** · M/O sửa hồ sơ theo `student.manage`. Liên kết, sửa hoặc kết thúc quan hệ cần quyền tương ứng đối với cả Student và Guardian theo policy. L chỉ thấy section học thuật được trả.
- **Validation và tương tác** · Kiểm ngày sinh, trình độ và trạng thái theo policy. Relationship bắt buộc, tối đa 48 ký tự. Khi kết thúc liên kết, nhập lý do và hiện tên hai hồ sơ để xác nhận. Server kiểm liên kết đang hiệu lực, trùng và scope hai phía.
- **Nghiệm thu** · Giáo vụ L không thấy phần contact Guardian. Quan hệ trùng bị từ chối và giữ lựa chọn. Sau khi kết thúc thành công, làm mới cả section quan hệ lẫn link đến hồ sơ liên quan theo quyền.

### 6. Guardians

- **Bố cục** · `/hub/parents` và `/hub/parents/[id]`. Tìm/lọc → bảng tên, trạng thái, contact được cấp → hồ sơ, thông tin liên hệ và học viên liên kết nếu API trả. Màn hẹp xếp card và form một cột.
- **Thao tác và quyền** · M/O có `guardian.read` theo scope và `guardian.manage` cho form tạo/sửa. Tìm theo email/điện thoại chỉ khi được cấp trường. F dùng projection riêng trong nghiệp vụ tài chính.
- **Validation và tương tác** · Tên 1–160 ký tự, email/điện thoại đúng định dạng khi nhập. Thay trạng thái lưu trữ kiểm quan hệ đang active trên server. Sau khi cập nhật, giữ trang chi tiết và làm mới dữ liệu hiển thị.
- **Nghiệm thu** · Form lỗi đánh dấu đúng contact field. Archive bị từ chối khi còn liên kết ngăn thao tác, giữ draft. Link học viên chỉ xuất hiện khi đồng thời có quyền và dữ liệu.

### 7. Teachers

- **Bố cục** · `/hub/teachers`, `/hub/teachers/[id]` và `/teacher/profile`. Danh sách tên, trạng thái → hồ sơ → nhóm lịch rảnh theo ngày hiệu lực. Mobile chuyển bảng thành card và lịch rảnh thành danh sách khung giờ.
- **Thao tác và quyền** · M/L quản lý hồ sơ và lịch rảnh theo `teacher.manage`. O chỉ xem projection tối thiểu phục vụ đặt lịch. T xem hồ sơ cá nhân và lịch rảnh được phép, ở chế độ đọc. Quản lý tài khoản thuộc khu vực Admin.
- **Validation và tương tác** · Tên 1–160 ký tự, tài khoản liên kết nếu có phải hợp lệ. Kiểm timezone IANA, weekday 1–7, khoảng giờ dương, tối đa 50 khoảng và quy tắc chống chồng. Archive kiểm các buổi tương lai theo server. Khi lỗi trùng, đánh dấu các dòng cần sửa.
- **Nghiệm thu** · Lưu lịch rảnh hợp lệ hiển thị đúng ngày hiệu lực. O không thấy cửa sổ lịch rảnh riêng tư ngoài projection. T không mở được hồ sơ của giáo viên khác qua URL.

### 8. Classes

- **Bố cục** · `/hub/classes`. Header và “Tạo lớp” → filter theo tên, Program, trạng thái → bảng lớp, chương trình, trình độ và sức chứa khi có dữ liệu. Mobile dùng card với thứ tự đọc tên, trạng thái, Program và sức chứa.
- **Thao tác và quyền** · M/L/O đọc theo `class.read` và scope. M/L tạo theo `class.manage`. T xem danh sách được phân công qua `/teacher/classes`.
- **Validation và tương tác** · Capacity là số nguyên dương theo hợp đồng. Level nếu chọn phải active và thuộc Program. Khi đổi Program, cập nhật danh sách Level và bỏ lựa chọn không còn hợp lệ. Mở chi tiết từ tên lớp.
- **Nghiệm thu** · Tạo lớp với Level sai Program bị chặn. Sau tạo thành công, lớp xuất hiện trong đúng bộ lọc hoặc UI cho biết bộ lọc cần đổi. O đọc theo scope và không thấy CTA tạo.

### 9. Class Details

- **Bố cục** · `/hub/classes/[id]` và `/teacher/classes/[id]`. Tóm tắt tên, Program và sức chứa → roster trong scope → phân công, ghi danh, lịch và lịch sử nếu projection trả. Mobile xếp mục dọc, form xếp lớp dùng trang đủ rộng.
- **Thao tác và quyền** · M/L sửa lớp và phân công theo `class.manage`. M/L/O xếp lớp theo `enrollment.place` và scope. M/L mở lịch lớp theo quyền. T xem roster tối thiểu của lớp được phân công hiệu lực và buổi được giao.
- **Validation và tương tác** · Kiểm Enrollment đúng Program, ngày hiệu lực, sức chứa, Teacher active và các ràng buộc roster. Xung đột giữ draft và cho tải lại số chỗ. Sau phân công, làm mới dữ liệu được cấp. Buổi đã tạo giữ Teacher snapshot theo hợp đồng.
- **Nghiệm thu** · Hai thao tác cạnh tranh chỗ cuối chỉ cập nhật UI theo kết quả API, thao tác thất bại thấy xung đột. T dạy thay mở được đúng buổi được giao, scope lớp và roster vẫn áp theo quyền lớp.

### 10. Schedule / Calendar

- **Bố cục** · `/hub/schedule`, `/hub/schedule/[id]` và nhánh `/teacher/schedule`. Thanh trước/sau/Hôm nay → ngày/tuần hoặc agenda → lọc lớp, giáo viên và chưa hoàn tất nếu hợp đồng cho phép → chi tiết buổi. Mobile mặc định agenda theo ngày. Desktop có thể mở lưới tuần và luôn có lựa chọn agenda.
- **Thao tác và quyền** · M/L đọc theo `schedule.read` và tạo/đổi/hủy/phân công dạy thay/tạo học bù theo `schedule.manage`. T xem lịch cá nhân và buổi dạy thay được giao. Đổi giờ dùng form với thao tác bàn phím.
- **Validation và tương tác** · Dùng giờ `Asia/Ho_Chi_Minh`. Cửa sổ 1–31 ngày, chuỗi từ 1–12 tuần theo hợp đồng, giờ kết thúc sau giờ bắt đầu. Đổi/hủy/dạy thay kiểm version, trạng thái, lý do và xung đột. Hiện lịch sử theo projection và giữ bộ lọc khi quay lại.
- **Nghiệm thu** · Mở được cùng một buổi từ agenda, lưới hoặc URL. Lọc chưa hoàn tất giữ đúng scope. Xung đột lịch giữ form. T thấy buổi dạy thay được cấp và không có nút quản lý lịch.

### 11. Attendance

- **Bố cục** · Trong chi tiết buổi `/hub/schedule/[id]` hoặc `/teacher/schedule/[id]`. Giờ và trạng thái buổi → tổng quan đã ghi/chưa ghi → roster với control từng học viên → Lưu điểm danh → ghi chú buổi học có nút lưu riêng. Mobile dùng dòng/cụm control chạm 44 px, vùng lưu không che nội dung hoặc focus.
- **Thao tác và quyền** · M/L và T theo `attendance.write`, `lesson_note.write` và điều kiện tài nguyên. T chỉ ghi buổi được giao hoặc dạy thay. Khi API trả buổi chỉ đọc, giữ roster và trạng thái theo projection.
- **Validation và tương tác** · Dùng roster theo ngày buổi và version hiện hành, tập điểm danh gửi qua PUT thay toàn bộ. Các giá trị là `present`, `late`, `excused`, `absent`. “Chưa ghi” là chưa có entry. Từ chối trùng hoặc học viên ngoài roster, tuân thủ cửa sổ ghi và khóa buổi hủy. Ghi chú tối đa 8.000 ký tự. Nếu 409, tải lại và đối chiếu draft trong tab trước khi lưu tiếp.
- **Nghiệm thu** · Người chưa nhập vẫn hiện “Chưa ghi”. Hai người cập nhật cùng version thì lần dùng version cũ thấy thông báo xung đột. Buổi hủy hoặc ngoài scope không ghi được. Sau lưu thành công cả roster và tóm tắt phản ánh dữ liệu API.

### 12. Tuition & Payments

- **Bố cục** · `/hub/tuition-plans`, `/hub/invoices`, `/hub/payments` và các URL chi tiết tương ứng có trong sitemap. Điều hướng liên kết ba nhóm → bộ lọc → bảng → chi tiết với kỳ, tiền tệ, số dư, trạng thái, dòng chứng từ và phân bổ. Mobile ưu tiên số tiền, đơn vị và trạng thái, dòng phân bổ thành card.
- **Thao tác và quyền** · M/F thao tác theo grant riêng của TuitionPlan, Invoice và Payment. Hóa đơn đi từ nháp sang phát hành, chỉ M duyệt giảm giá. Khoản thu đi từ ghi nhận sang xác nhận rồi phân bổ. CTA hiển thị theo quyền và trạng thái. Các nguồn chọn Enrollment và Invoice dùng projection tài chính.
- **Validation và tương tác** · Bảng phí theo Program và thời gian hiệu lực. Kỳ `YYYY-MM`, duy nhất theo Enrollment/kỳ. VND nguyên, USD tối đa hai số lẻ. Ngày nhận không ở tương lai, chuyển khoản cần tham chiếu. Phân bổ tối đa 100 dòng, hóa đơn đã phát hành, cùng tiền tệ, không trùng và không vượt số dư. Dialog ghi rõ chứng từ, số tiền và đơn vị. Dùng key khi V2 yêu cầu và đọc số dư mới khi xung đột.
- **Nghiệm thu** · F ghi nhận và xác nhận được theo grant, không có CTA duyệt giảm giá. Xác nhận cập nhật thực thu, phân bổ cập nhật công nợ sau commit. Retry cùng payload theo hợp đồng không tạo giao dịch trùng. VND và USD hiển thị độc lập.

### 13. Reports

- **Bố cục** · `/hub/reports`. Điều hướng lĩnh vực → kỳ, bộ lọc và mốc chốt → KPI → chart hoặc bảng dữ liệu → link đến hàng nguồn trong scope. Desktop dùng grid KPI, mobile xếp dọc và biểu đồ có phương án đọc bằng bảng.
- **Thao tác và quyền** · M xem nhóm có quyền. L xem học vụ, O xem tuyển sinh và F xem tài chính theo `report.read`. Khi mở hàng nguồn, quyền được kiểm lại. Giữ các bộ lọc an toàn được API đích hỗ trợ.
- **Validation và tương tác** · Cặp `from/to` hợp lệ hoặc bỏ cả hai, khoảng tối đa 366 ngày tính cả hai đầu theo giờ VN. Hiện đơn vị, ngày chốt và phân biệt số liệu trong kỳ với snapshot hiện tại. Áp đúng quyền, section và filter. Hiện KPI theo tiền tệ và giải thích khi bộ lọc không áp dụng cho một KPI.
- **Nghiệm thu** · Từ chối kỳ sai và giữ bộ lọc. Kết quả bảng và chart khớp số liệu và nguồn. KPI 0, trị null và lỗi tải có ba trạng thái đọc được. Link nguồn vẫn giới hạn phạm vi sau khi mở trực tiếp.

### 14. Teacher Dashboard

- **Bố cục** · `/teacher`. Header → buổi tiếp theo với thời gian VN và CTA “Mở buổi học” → agenda buổi dạy/học thử được giao → liên kết lớp và hồ sơ. Mobile giữ buổi kế tiếp ở đầu và dùng một cột. Desktop có thể đặt agenda và lối vào nghiệp vụ cạnh nhau.
- **Thao tác và quyền** · T có `dashboard.read` với section teacher. Mỗi CTA kiểm quyền tài nguyên. Điều hướng đến chi tiết buổi học, trial hoặc lớp theo đúng phân công. Hiện CTA điểm danh trong chi tiết buổi theo writable và grant.
- **Validation và tương tác** · Scope lấy từ actor, assignment và Teacher snapshot của buổi. Chỉ trình bày hàng API cấp, dùng ngày/giờ VN. Nếu không có buổi, hiện “Chưa có buổi được phân công” và link mở lịch cá nhân. Khi một hàng được đổi hoặc hủy, làm mới agenda và trạng thái buổi.
- **Nghiệm thu** · Giáo viên thấy ca được giao và ca dạy thay đúng giờ. Ca ngoài scope không truy xuất được qua link trực tiếp. Dashboard và trang buổi không hiện contact người giám hộ, CRM hoặc tài chính.

### Wireframe luồng nghiệp vụ

| Màn hình | Vùng chính trên desktop | Thứ tự trên mobile |
|---|---|---|
| Dashboard | `[Tổng quan] → [KPI theo phạm vi] → [Việc cần xử lý] → [Danh sách nguồn được cấp]` | `[Việc ưu tiên theo vai trò] → [KPI/agenda] → [Link chi tiết]` |
| CRM và danh bạ | `[Bộ lọc] [CTA] → [Bảng hồ sơ] [Tóm tắt · Timeline · Hành động]` | `[Bộ lọc] → [Card] → [Trang chi tiết] → [Form]` |
| Lịch và điểm danh | `[Hôm nay · Điều hướng ngày] → [Lịch tuần hoặc Agenda] → [Buổi · Roster · Lưu]` | `[Chọn ngày] → [Agenda] → [Buổi] → [Roster · Lưu] → [Ghi chú]` |
| Finance và Reports | `[Nhóm · Kỳ · Tiền tệ] → [KPI hoặc tóm tắt chứng từ] → [Bảng nguồn hoặc phân bổ]` | `[Nhóm] → [Bộ lọc] → [Tiền và trạng thái] → [Dòng dữ liệu]` |

## Đề xuất các quyết định cần phê duyệt

| Nhóm quyết định | Điểm cần xác nhận |
|---|---|
| Phạm vi sản phẩm | Đối chiếu PRD và ID yêu cầu. Chốt phạm vi UI Quản trị tài khoản, Audit và invite/reset cho từng phase. |
| Nhận diện Hoper | Duyệt logo, tên hiển thị theo khu vực, bộ màu và các cặp tương phản, font và icon, nội dung Việt/Anh, ảnh và hồ sơ giáo viên, chương trình công khai và consent. |
| Điều hướng và responsive | Duyệt nhóm sidebar theo vai trò, rail tablet, ngưỡng list/detail, vị trí CTA mobile, lưới tuần và agenda mặc định. |
| Nghiệp vụ và quyền | Chốt quyền can thiệp lịch thử của Academic Lead, cửa sổ sửa chuyên cần và quyền đọc buổi cũ của Teacher. Duyệt quy tắc quan hệ Guardian và những projection hoặc lịch sử cần bổ sung. |
| Tài chính và báo cáo | Chốt điều kiện tách người ghi và xác nhận, hiệu lực học phí, phạm vi override theo lớp nếu cần, định nghĩa KPI, cutoff, bộ lọc và drill-down theo vai trò. |
| Hệ component và nghiệm thu | Duyệt việc dùng Tailwind CSS v4 và shadcn/ui khi triển khai, mức mật độ desktop, và review prototype theo tiêu chí từng màn hình, WCAG 2.2 AA và kiểm thử scope. |

## Ghi chú triển khai frontend

- AppShell, điều hướng theo vai trò và component nội bộ dùng token CSS A3, với Inter nếu có sẵn trên máy và system-ui dự phòng. Bảng dùng cùng dữ liệu để trình bày thành thẻ khi vùng làm việc hẹp. Chi tiết dùng route riêng và bộ lọc danh sách nằm trong bộ nhớ của phiên làm việc trên tab.
- Lịch mặc định theo ngày, hiển thị theo giờ Việt Nam. Lưới 7 ngày là lựa chọn desktop khi trang hiện tại chứa toàn bộ buổi trong khoảng. Dashboard giáo viên dùng hàng đợi Dashboard V2, thấy ca dạy thay qua phân công của buổi. Projection này giới hạn lịch sắp tới và không cung cấp nhãn riêng cho ca dạy thay.
- Điểm danh dùng roster và version do API trả. Sau xung đột, giao diện tải dữ liệu mới, giữ lựa chọn chưa lưu trong tab và hiển thị giá trị mới cạnh các lựa chọn khác nhau. Quyền ghi và cửa sổ chỉnh sửa lấy từ API.
- Số liệu danh tính Admin, KPI theo vai trò và tiền tệ lấy từ V2. Hóa đơn và khoản thu dùng cùng API V2, giữ đơn vị trên từng số tiền và các bước xác nhận riêng. Các lối vào tài khoản, audit, invite và reset cần màn hình tương ứng trước khi xuất hiện.
- Quyết định trình bày dùng bản đề xuất trong tài liệu vì chưa tìm thấy PRD gốc hoặc Brand Strategy. Phê duyệt nhận diện, quyền và projection, quy tắc học phí và định nghĩa KPI vẫn theo các mục trên.

### Kiểm thử local ngày 03/12/2026

- `npm.cmd run typecheck`, `npm.cmd test` và `npm.cmd run build` đạt. Bộ test tự động có 9 ca đạt.
- Kiểm trên Edge với MySQL `hoper_test` cách ly và API thật. Luồng mẫu đi từ form đăng ký đến Lead, phân công, học thử, kết quả và ghi danh vào lớp. Luồng tài chính đi từ bảng phí đến hóa đơn, phát hành, ghi nhận, xác nhận và phân bổ khoản thu. Báo cáo hiển thị đúng công nợ sau phân bổ và giữ VND, USD riêng.
- Kiểm sáu vai trò, URL Lead ngoài scope, điều hướng giáo viên dạy thay và scope lớp, điểm danh chỉ đọc trước giờ bắt đầu, xung đột version giữ bản nháp, lưu điểm danh và ghi chú, tải lại sau lỗi 503 mô phỏng, tìm kiếm rỗng và xóa bộ lọc.
- Kiểm bố cục ở 390, 768 và 1440 px, tăng cỡ chữ lên 200% trên báo cáo ở 320 và 1024 px, và thử đóng drawer bằng Escape. Chưa nghiệm thu đầy đủ bằng trình đọc màn hình hoặc trên thiết bị thật.
