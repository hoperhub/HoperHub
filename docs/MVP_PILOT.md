# Staging, pilot và bàn giao MVP

## Khởi tạo staging

Chạy Next.js sau reverse proxy HTTPS. Next.js chuyển tiếp API tới NestJS trong mạng nội bộ. Dùng một schema MySQL 8.4 riêng cho staging với tài khoản chỉ có quyền trên schema này. Giới hạn tần suất tại reverse proxy theo IP truy cập.

| Biến | Giá trị |
| --- | --- |
| `HOPER_ORIGIN` | Origin HTTPS của staging, ví dụ `https://staging.example.test`. Dùng đúng origin để cookie có cờ Secure |
| `HOPER_MYSQL_URL` | URL MySQL của schema staging đã tạo, dạng `mysql://user:password@host:3306/schema?tls=true`. Mã hóa ký tự đặc biệt trong thông tin đăng nhập theo chuẩn URL |
| `HOPER_MYSQL_CA_FILE` | Đường dẫn chứng chỉ CA nếu máy chủ MySQL dùng CA riêng |
| `HOPER_MYSQL_TEST_URL` | URL máy chủ kiểm thử có quyền tạo và xóa schema tạm. Có thể đặt `HOPER_MYSQL_PILOT_URL` riêng cho lệnh pilot |
| `HOPER_ADMIN_EMAIL` | Email Admin kỹ thuật riêng, dùng khi tạo DB lần đầu |
| `HOPER_ADMIN_PASSWORD` | Mật khẩu Admin ban đầu dài 12–128 ký tự, cấp từ kho bí mật của môi trường |
| `HOPER_HOST`, `PORT` | Mặc định `127.0.0.1` và `3000` |
| `HOPER_BACKEND_PORT` | Cổng NestJS nội bộ, mặc định `4000` |
| `HOPER_BACKEND_URL` | Địa chỉ NestJS khi chạy hai ứng dụng riêng, mặc định `http://127.0.0.1:4000` |

Chạy `npm ci`, `npm run check`, `npm test`, `npm run build`, rồi `npm start`. NestJS áp dụng các migration còn thiếu trước khi nhận yêu cầu. Sau khởi tạo, gỡ các biến bootstrap riêng của Admin khỏi môi trường tiến trình. Admin dùng màn hình tài khoản để mời Rio, Sandy, giáo viên và đội vận hành. Chạy bằng dữ liệu mẫu hoặc dữ liệu đã ẩn danh trong vòng nghiệm thu kỹ thuật.

## Chuẩn bị dữ liệu Sheet

Bộ [CSV diễn tập](../fixtures/pilot/) dùng thông tin tự tạo của một lớp. Ba tệp lần lượt chứa học viên và liên kết gia đình, lịch và điểm danh, các khoản thu. Giữ mã dòng dưới dạng văn bản và số tiền dưới dạng số nguyên VND khi đối chiếu với Google Sheets.

```powershell
npm run pilot
```

Lệnh chạy qua API với vai trò Rio, Sandy, giáo viên, học phí và phụ huynh. Mỗi lần tạo hai schema MySQL tạm và một thư mục mới trong `.runtime/pilot/`. Lệnh xuất bản sao lưu rồi khôi phục sang schema thứ hai để đối chiếu. Tệp `reconciliation.json` lưu mã lô, liên kết từ mã dòng CSV đến mã Hub và kết quả trước, sau khôi phục.

Dùng `npm run pilot -- --serve` để mở bản khôi phục trên [localhost:3004](http://127.0.0.1:3004/login). Dùng tài khoản mẫu trong [README](../README.md). Đặt `HOPER_DEMO_PASSWORD` trước khi chạy nếu đăng nhập qua trình duyệt. Tài khoản phụ huynh `family-1@pilot.example.test` dùng cùng mật khẩu demo, có hai học viên liên kết và một báo cáo đã công bố.

Với lớp thật, Rio và Sandy chọn một lớp và cung cấp bản sao Sheet đã ẩn danh cho staging. Đối chiếu mã dòng, chương trình, giáo viên, học viên, liên kết phụ huynh, ngày hiệu lực và các khoản VND. Chốt cách xử lý ghi danh hoặc hóa đơn đã có với người vận hành trước khi chuyển. Lệnh diễn tập chỉ đọc bộ CSV mẫu trong repo.

| Nhóm đối chiếu | Căn cứ |
| --- | --- |
| Học viên và gia đình | Số học viên, liên kết và tên trùng cần rà soát |
| Lớp và lịch | Giáo viên, ngày xếp lớp, ngày theo giờ Việt Nam và ngoại lệ |
| Học phí | Phải thu, từng khoản nhận, tham chiếu, số dư và tổng theo kỳ |

## Sao lưu và diễn tập khôi phục

Dùng lệnh snapshot để lấy dữ liệu MySQL tại cùng một thời điểm, kể cả khi ứng dụng đang chạy. Lệnh từ chối ghi đè tệp sao lưu và chỉ khôi phục vào schema trống. Bản sao chứa hồ sơ và thông tin xác thực đã băm. Giữ tệp trong vùng chỉ người phụ trách được phép đọc.

```powershell
npm run snapshot -- export C:/hoper/backup/staging-before-pilot.json
# Đổi HOPER_MYSQL_URL của phiên lệnh sang schema khôi phục mới
npm run snapshot -- restore C:/hoper/backup/staging-before-pilot.json
```

Trên môi trường phục hồi tách biệt, trỏ `HOPER_MYSQL_URL` đến schema khôi phục. Xác nhận số hồ sơ và lớp, đối chiếu hóa đơn và giao dịch mẫu, rồi lưu kết quả cùng tên người xác nhận. Phiên đăng nhập và lời mời cũ cần được cấp lại. Khi chuyển dữ liệu SQLite cũ, dùng `npm run db:import-sqlite -- <old.sqlite>` với URL MySQL mới, giữ bản nguồn để đối chiếu. Nếu cần quay lại sau khi đã ghi thu trên bản mới, sao lưu cả hai nguồn và đối chiếu giao dịch phát sinh trước khi chuyển.

## Nghiệm thu với đội Hoper

| Mốc | Bằng chứng cần lưu |
| --- | --- |
| Rio duyệt tuyển sinh | Mã đăng ký, lượt ghi danh, lớp, nguồn và kiểm tra gửi lại |
| Sandy và giáo viên duyệt lịch | Danh sách buổi đã qua chưa hoàn tất khớp kỳ báo cáo, lịch coaching đụng giờ lớp bị chặn, điểm danh và nhật ký trên điện thoại |
| Người phụ trách học phí duyệt kỳ | Hóa đơn 1.000.000 đồng, hai khoản thu, số dư 0 và trạng thái đối soát |
| Sandy và phụ huynh duyệt Growth | Một báo cáo được duyệt, công bố và xem theo đúng học viên. Đường dẫn báo cáo hết hiệu lực với phụ huynh sau khi thu hồi quyền |
| Người phụ trách kỹ thuật duyệt khôi phục | Snapshot, kết quả diễn tập và người có quyền xử lý |
| Đội pilot chốt phát hành | Lớp thử, ít nhất một tuần dạy, một kỳ học phí và đầu mối hỗ trợ sau phát hành |

Khi hệ thống gián đoạn, người vận hành ghi tạm lịch, điểm danh và khoản thu theo mẫu nội bộ do đầu mối pilot chốt. Khi hệ thống hoạt động lại, đối chiếu mã lớp, buổi, hóa đơn và tham chiếu giao dịch trước khi nhập bổ sung. Ghi lại ai xác minh và thời điểm hoàn thành đối chiếu.
