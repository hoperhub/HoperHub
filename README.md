# Hoper Hub

Next.js App Router, NestJS và MySQL. Root hiện hỗ trợ demo local hành trình P0 từ đăng ký học thử đến lớp, chuyên cần, hóa đơn, khoản thu và báo cáo. Chưa sẵn sàng mở intake thật hoặc phát hành production. [Tiến độ](docs/13_IMPLEMENTATION_PROGRESS.md) · [Kết quả kiểm thử](docs/08_TEST_PLAN.md#kết-quả-thực-thi-b8)

## Demo liên thông B8

1. Dùng một MySQL loopback mới, chỉ chứa dữ liệu giả lập. Dùng `hoper_dev` để demo thủ công, hoặc provision riêng `hoper_test` và cấp user của ứng dụng quyền trên schema đó để chạy smoke. Compose mặc định tạo **`hoper_dev`**, không tự tạo `hoper_test`. Không đổi tên schema trong URL để trỏ vào dữ liệu đang sử dụng.
2. Làm theo phần thiết lập bên dưới. Đặt `HOPER_TRIAL_DEMO=1` **trước** khi seed/khởi động API. Không đặt giá học phí thật hoặc thông tin thật vào fixture.
3. Mở `/vi/trial` hoặc `/en/trial`, gửi yêu cầu, lưu mã tiếp nhận. Đăng nhập Manager (`ceo@example.test`), tìm mã tại `/hub/leads`, phân công `admissions@example.test`, ghi tư vấn, rồi đặt lịch thử. Sau giờ bắt đầu buổi thử, ghi kết quả và chuyển Lead vào một lớp cùng chương trình. Nếu form công khai không thu tên học viên, nhập tên mẫu khi chuyển đổi.
4. Manager phân công Teacher và tạo buổi học. Từ khi buổi bắt đầu, `teacher@example.test` có thể ghi điểm danh và ghi chú ở `/teacher/schedule`. Các ca smoke chỉ dời thời gian những buổi giả do chúng tạo để không phải đợi; kết quả và điểm danh vẫn được ghi qua API thật.
5. Manager lập bảng phí giả, phát hành hóa đơn cho Enrollment, ghi nhận khoản thu, xác nhận rồi phân bổ. Mở `/hub/reports?section=finance`: xác nhận làm tăng thực thu, còn phân bổ làm giảm công nợ. Seed không có mức học phí; Manager có quyền thực hiện demo mà không cần tạo thêm tài khoản Finance.

### Chạy kiểm thử lại

- `npm run build`, `npm run typecheck`, `npm test`; không có script lint trong hai workspace.
- Khi API/web chạy qua cùng origin và MySQL mới chỉ có migration + seed demo, chạy `npm run test:journey`. Kịch bản kiểm dữ liệu MySQL xuyên suốt và tạo lớp, bảng phí, hóa đơn và tài khoản Finance giả. Dùng fixture mới cho mỗi lần chạy.
- Để nối với form trình duyệt, gửi một yêu cầu giả bằng địa chỉ `@example.test` qua trang Trial. Đặt `HOPER_E2E_REFERENCE` bằng mã `TR-…` vừa nhận rồi chạy cùng lệnh trước khi phân công Lead. Khi kịch bản in `teacherPath`, mở đường dẫn đó với tài khoản Teacher, chọn **Có mặt** và lưu; sau đó lưu ghi chú `Fictional journey lesson`. Kịch bản sẽ tiếp tục tới báo cáo. Bỏ biến môi trường để chạy API-only.
- Smoke riêng: `test:smoke`, `test:public`, `test:admissions`, `test:people`, `test:academic`, `test:finance`, `test:reporting` (chạy bằng `npm run <script>`). Dùng DB mới cho các nhóm có phép đếm cố định và khởi động lại API giữa các nhóm để không dùng chung hạn mức login/intake. Trên Windows PowerShell có thể dùng `npm.cmd` thay cho `npm`.

## B6: Học phí và khoản thu

Chạy migration, khởi động API và web, sau đó dùng tài khoản quản lý để mở `/hub/tuition-plans`, `/hub/invoices` và `/hub/payments`. Tạo bảng phí giả theo chương trình và loại tiền, lập hóa đơn từ ghi danh, duyệt giảm giá nếu cần, rồi phát hành. Ghi nhận tiền thật sự đã nhận qua giao diện thủ công, xác nhận, sau đó phân bổ vào hóa đơn cùng loại tiền. Với môi trường thử nghiệm, chỉ dùng hồ sơ và tiền giả lập; seed không đặt mức học phí.

`npm run test:finance` yêu cầu API và web đang chạy trên schema `hoper_test` cách ly với các tài khoản seed. Smoke tạo dữ liệu tài chính giả và chỉnh ngày đến hạn của một hóa đơn giả để kiểm quá hạn; không chạy trên DB dùng chung.

## B5: Học vụ

Sau khi chạy migration và seed, đăng nhập bằng tài khoản quản lý để mở `/hub/catalog`, `/hub/classes`, `/hub/enrollments` hoặc `/hub/schedule`. Tạo chương trình/lớp, phân công Teacher theo ngày hiệu lực, ghi danh, rồi sinh lịch tuần. Lead đã học thử có thể ghi danh vào lớp cùng chương trình từ CRM. Teacher xem lớp/buổi được giao qua `/teacher/classes` và `/teacher/schedule`.

Chạy `npm run test:academic` khi API và web đang chạy với dữ liệu giả trên MySQL `hoper_test` cách ly. Chạy `npm test` để kiểm các phép tính ngày giờ và mặc định lịch tuần.

## Chạy trên máy phát triển

Cần Node.js 24 trở lên, npm và MySQL 8.4. Có thể dùng Docker Compose để tạo một database riêng cho dự án.

1. Chạy `npm ci` ở root.
2. Sao chép `.env.example` thành `.env`. Tạo giá trị khác nhau cho `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `HOPER_CSRF_SECRET` và `HOPER_DEV_PASSWORD`. Dùng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` để sinh giá trị. Đặt `HOPER_DATABASE_URL` theo dạng `mysql://hoper:<MYSQL_PASSWORD>@127.0.0.1:3307/hoper_dev`. Giữ `.env` ở máy cục bộ.
3. Chạy `docker compose up -d mysql`. Sau khi MySQL sẵn sàng, tạo thư mục `.local` và chạy `docker compose cp mysql:/var/lib/mysql/ca.pem .local/mysql-ca.pem` để dùng CA của chính database này. Sau đó chạy `npm run db:migrate` và `npm run db:seed`. Migration và seed chạy riêng với tiến trình web/API. Cả hai script chỉ chấp nhận schema cục bộ `hoper_dev` hoặc `hoper_test`.
4. Mở hai terminal ở root và chạy `npm run dev:api` và `npm run dev:web`. Dùng chính xác `http://localhost:3000` nếu giữ mặc định `HOPER_ORIGIN`.
5. Đăng nhập bằng `admin@example.test`, `ceo@example.test` hoặc `teacher@example.test` với mật khẩu mẫu đã đặt trong `HOPER_DEV_PASSWORD`. Seed giữ nguyên tài khoản đã tồn tại, kể cả khi giá trị này thay đổi.

API mặc định ở loopback cổng 4000. Swagger ở `http://127.0.0.1:4000/api/docs` khi phát triển. Nếu đổi cổng, đặt `HOPER_API_URL` cho tiến trình Next.js và cập nhật `HOPER_API_PORT` cho API.

## Kiểm tra

- `npm run typecheck` kiểm TypeScript ở hai workspace.
- `npm test` chạy ca mật khẩu, session, CSRF, RBAC và giới hạn schema cục bộ.
- `npm run build` tạo bản build cho cả hai ứng dụng.
- `npm run test:ui` chạy Playwright bằng Microsoft Edge đã cài sẵn. Dùng API và web qua cùng origin loopback, MySQL `hoper_test` mới chỉ có migration và seed demo, rồi truyền `HOPER_ORIGIN`, `HOPER_DATABASE_URL`, `HOPER_MYSQL_CA_FILE`, `HOPER_DEV_PASSWORD` và `HOPER_TRIAL_DEMO=1` của fixture vào tiến trình test. Chạy `npm run build` trước để có backend dist cho ca liên thông. Ảnh và kết quả nằm trong `.local/playwright/`. Dùng fixture mới mỗi lượt. [Báo cáo kiểm thử giao diện](docs/UI_TEST_REPORT.md)
- `npm run test:smoke` dùng tài khoản giả lập để kiểm tra web, MySQL readiness, validation, đăng nhập, phân quyền và thu hồi phiên. Chạy sau khi migration, seed, web và API đã sẵn sàng.
- Với schema thử nghiệm mới chỉ chứa seed, đặt `HOPER_B1_LIFECYCLE_SMOKE=1` trước khi chạy smoke để kiểm thêm khóa/mở khóa tài khoản mẫu, bảo vệ Admin cuối và audit. Không bật tùy chọn này trên dữ liệu dùng chung.

Kiểm tra thủ công: mở trang chủ khi chưa đăng nhập, rồi đăng nhập lần lượt bằng ba tài khoản mẫu. Xác nhận Admin và quản lý vào `/hub` với tiêu đề khác nhau, Teacher vào `/teacher`, và đăng xuất đưa về trang đăng nhập. Trong Swagger, xác nhận `PATCH /api/v1/users/{id}` và `GET /api/v1/audit`; dùng smoke cho thao tác ghi qua proxy với Origin và CSRF hợp lệ.

B1 cung cấp login/logout, guard và quản trị vai trò, trạng thái tài khoản. Admin có quyền của các vai trò khác và có thể đổi vai trò, khóa hoặc mở khóa tài khoản tại `/hub/accounts`. Chỉ Admin được cập nhật tài khoản và đọc 50 sự kiện quản trị gần nhất qua API. Thay đổi thu hồi phiên của tài khoản đích và ghi audit cùng giao dịch. [Kiến trúc](docs/02_SYSTEM_ARCHITECTURE.md) · [Tiến độ](docs/13_IMPLEMENTATION_PROGRESS.md)

## B2: Kiểm thử website và đăng ký học thử

Website ở `/`, `/vi` và `/en`. Intake mặc định đóng. Trên MySQL local cách ly, đặt `HOPER_TRIAL_DEMO=1`, chạy `npm run db:migrate` và `npm run db:seed`, rồi khởi động API và web như trên. Mở `/vi/trial` hoặc `/en/trial` và chỉ dùng thông tin giả lập. Form thu tên người liên hệ và một email hoặc số điện thoại; không cần tên/ngày sinh của trẻ.

Trên schema mới `hoper_test`, chạy `npm run test:public` để kiểm website, API và dữ liệu MySQL. Smoke tạo Lead giả và chạy đến ngưỡng 429; để kiểm thủ công ngay sau đó, khởi động lại API local. Giới hạn demo là 10 yêu cầu hợp lệ về DTO mỗi 10 phút trên mỗi kết nối nguồn, cộng giới hạn tổng theo tiến trình. Khi dùng Next proxy, các khách qua cùng proxy chia sẻ bucket; không dùng header IP tự khai báo để mở rộng hạn mức. Cấu hình giới hạn tại proxy tin cậy trước khi phát hành.

## B3: Kiểm thử tuyển sinh

Chạy migration và seed như trên. Đăng nhập `ceo@example.test` để mở `/hub/leads`: tìm yêu cầu giả từ website, phân công `admissions@example.test`, ghi tư vấn, đặt và đổi lịch, rồi theo dõi lịch sử. Giáo viên mẫu chỉ thấy lịch của mình ở `/teacher/trials`. Màn hình dùng giờ Việt Nam; API nhận ngày giờ ISO có múi giờ. Không dùng thông tin học viên thật.

Với schema `hoper_test` cách ly mới, bật demo, khởi động API/web rồi chạy `npm run test:admissions`. Ca kiểm tạo thêm tài khoản giả, Lead và lịch, và đặt thời gian một số buổi giả về quá khứ để xác minh kết quả. Nếu vừa chạy smoke B2, khởi động lại API local trước để xóa giới hạn thử nghiệm. Từ B5, khi chọn lớp cho Lead đã học thử, chuyển đổi tạo hoặc dùng lại các hồ sơ People rồi tạo Enrollment thật.

## B4: Kiểm thử danh bạ

Chạy lại migration và seed. Thử tạo và chỉnh sửa hồ sơ giả trong `/hub/students`, `/hub/parents` và `/hub/teachers` với tài khoản quản lý. Tài khoản Teacher thấy hồ sơ cá nhân ở `/teacher/profile`. Với Lead đã học thử, dùng **Tạo hoặc liên kết hồ sơ**; kết quả là chờ ghi danh, không tạo Enrollment.

Dùng `npm run test:people` trên schema `hoper_test` cách ly với demo bật. Khởi động lại API nếu vừa chạy một nhóm smoke khác vì login có giới hạn tần suất. Không dùng dữ liệu thật.
