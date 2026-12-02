# Hoper Hub

Hoper Hub dùng **Next.js App Router và React** cho frontend, **NestJS** cho API và **MySQL 8.4** cho dữ liệu. Backend chạy trên Node.js 24 trở lên và kết nối MySQL qua `mysql2`.

- [frontend/](frontend/) chứa các trang Next.js, biểu mẫu React, giao diện nghiệp vụ Hub và bản demo giao diện gốc.
- [backend/](backend/) chứa NestJS, các luồng API, migration MySQL, công cụ sao lưu và bộ kiểm thử.

Chạy các lệnh npm từ thư mục gốc. Next.js phục vụ giao diện và chuyển tiếp API cùng địa chỉ tới NestJS, để trình duyệt dùng một origin cho cả đăng nhập và thao tác nghiệp vụ.

## Chạy thử trên máy

Chạy từ thư mục gốc với Docker Desktop đang hoạt động. Tạo cấu hình cục bộ lần đầu.

```powershell
npm ci
New-Item -ItemType Directory -Force .runtime
if (-not (Test-Path .runtime/mysql.env)) {
  $mysqlPassword = node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
  $mysqlUrl = "mysql://root:${mysqlPassword}@127.0.0.1:3307"
  @(
    "HOPER_MYSQL_LOCAL_PASSWORD=$mysqlPassword"
    "HOPER_MYSQL_DEMO_URL=$mysqlUrl/hoperhub_demo"
    "HOPER_MYSQL_TEST_URL=$mysqlUrl/hoperhub_test"
    "HOPER_MYSQL_RSA_KEY_FILE=.runtime/mysql-public.pem"
  ) | Set-Content -Encoding ascii .runtime/mysql.env
}
docker compose --env-file .runtime/mysql.env up -d --wait
docker compose --env-file .runtime/mysql.env exec -T mysql cat /var/lib/mysql/public_key.pem |
  Set-Content -Encoding ascii .runtime/mysql-public.pem
$env:HOPER_DEMO_PASSWORD = (node -e "console.log(require('crypto').randomBytes(24).toString('hex'))")
npm run demo
```

Mở [website](http://127.0.0.1:3000/), [form học thử](http://127.0.0.1:3000/dang-ky-hoc-thu) hoặc [đăng nhập Hub](http://127.0.0.1:3000/login). Demo lưu dữ liệu trong schema `hoperhub_demo` trên volume MySQL cục bộ. Giao diện tham chiếu ban đầu truy cập qua `/demo` trong chế độ này.

Nếu chuyển demo cũ, dừng máy chủ ghi vào SQLite và chạy `npm run db:import-sqlite -- --demo .runtime/demo.sqlite` **trước lần khởi động đầu tiên** với schema MySQL demo mới. Lệnh giữ nguyên tệp nguồn, chuyển bản ghi theo thứ tự khóa ngoại và đối chiếu từng bảng. Sau khi chuyển, đăng nhập lại và cấp lại lời mời đang chờ.

| Tài khoản mẫu | Vai trò | Công việc |
| --- | --- | --- |
| `admin@hoper.test` | Quản trị hệ thống | Mời tài khoản, cấp vai trò, khóa và tra nhật ký |
| `ceo@hoper.test` | Rio | Tuyển sinh, lớp, học phí và báo cáo |
| `academic@hoper.test` | Sandy | Hồ sơ, lớp, lịch, điểm danh và báo cáo học thuật |
| `admissions@hoper.test` | Tuyển sinh | Hồ sơ đăng ký, tư vấn, học thử, ghi danh và xếp lớp |
| `teacher@hoper.test` | Giáo viên | Lớp, lịch thử và buổi được giao, điểm danh, nhật ký |
| `finance@hoper.test` | Học phí | Phát hành, ghi khoản thu, đối soát và báo cáo tài chính |

Mật khẩu dùng chung lấy từ `HOPER_DEMO_PASSWORD`. Giữ lại giá trị này để mở lại cùng schema. Với schema demo cũ dùng mật khẩu mặc định, hãy tạo schema demo mới để dùng mật khẩu mới. Demo chỉ lắng nghe trên địa chỉ loopback.

## Chạy bản build

```powershell
npm run build
npm start
```

`npm start` chạy Next.js ở cổng 3000 và NestJS ở cổng nội bộ 4000 sau khi thiết lập biến staging. Có thể chạy riêng `npm run backend` và `npm run frontend`. Nếu NestJS dùng địa chỉ khác, đặt `HOPER_BACKEND_URL` cho tiến trình frontend và `HOPER_ORIGIN` cho backend theo URL mà người dùng mở.

## Thử một lớp

1. Gửi form bằng dữ liệu giả. Mở Hub bằng tài khoản Rio hoặc tuyển sinh, mở hồ sơ, phân công, ghi tư vấn và đặt lịch thử.
2. Ghi kết quả buổi thử, xác nhận ghi danh và xếp học viên vào lớp có cùng chương trình. Chế độ demo có sẵn lớp thử nghiệm và Ngọc Mai.
3. Sandy mở lịch giảng dạy, tạo lịch lặp theo tuần và thử đổi riêng một buổi. Kiểm tra ngày hiệu lực của phân công và lượt xếp lớp.
4. Giáo viên mở trang của mình trên điện thoại, chọn buổi, lưu điểm danh rồi lưu nhật ký. Buổi qua giờ chỉ rời danh sách theo dõi của Sandy khi cả hai phần đã hoàn tất hoặc khi buổi đã hủy.
5. Học phí tạo hóa đơn nháp 1.000.000 đồng, phát hành, ghi hai khoản 400.000 và 600.000 đồng rồi xác nhận đối soát. Kiểm tra công nợ bằng 0 và đối chiếu hai khoản thu trong Báo cáo.
6. Admin tạo liên kết mời và chuyển riêng cho người nhận. Liên kết dùng một lần trong 48 giờ. Thử khóa tài khoản mẫu bổ sung trong khi tài khoản đó đang đăng nhập.

## API và kiểm thử

- [Hợp đồng OpenAPI](docs/openapi.json), cũng có tại `/openapi.json` khi máy chủ đang chạy.
- `npm run check` kiểm tra cú pháp JavaScript. `npm test` dùng `HOPER_MYSQL_TEST_URL` để tạo các schema kiểm thử riêng và dọn chúng khi kết thúc. GitHub Actions chạy với MySQL 8.4.
- Giờ lịch nhập theo giờ Việt Nam, lưu dưới dạng UTC. Ngày nghiệp vụ và kỳ học phí dùng ngày Việt Nam.
- Hóa đơn phát hành theo từng lượt ghi danh và tháng. Tổng học phí nhập bằng số nguyên VND. Công nợ báo cáo là số đã phát hành đến ngày cuối kỳ trừ các khoản thu đến cùng ngày. Đã thu trong kỳ tính theo ngày nhận tiền.
- Hệ thống giữ một vai trò trên mỗi tài khoản, một phân công giáo viên chính theo ngày và một lượt xếp lớp đang mở trên mỗi lượt ghi danh. Chuyển lớp có hiệu lực theo ngày. Có thể thay giáo viên hoặc đổi riêng giờ của một buổi.
- Gửi lại form cùng học viên, liên hệ và chương trình trong 7 ngày sẽ nhận cùng mã. Đăng ký cho học viên khác vẫn có mã riêng.

Ma trận vai trò, chương trình mẫu, quy tắc ghi danh và học phí ở đây là mặc định chạy thử để đội Hoper duyệt.

## Đưa lên staging

Xem [hướng dẫn staging và pilot](docs/MVP_PILOT.md) để khởi tạo Admin riêng, đưa lên HTTPS, sao lưu, phục hồi và ghi kết quả nghiệm thu.

## Phase 2 · Growth

Xem [luồng kiểm thử Growth](docs/GROWTH.md) để thiết lập tiêu chí, ghi đánh giá và coaching, duyệt báo cáo, công bố Challenge Club và mời phụ huynh vào `/parent`. Migration Growth tự áp dụng khi khởi động trên cơ sở dữ liệu Phase 1.

## Phase 3 · Scale

[Hướng dẫn Scale](docs/SCALE.md) mô tả cách thử chi phí, bảng lương, phê duyệt, hộp thư và đồng bộ lịch trên môi trường giả lập.
