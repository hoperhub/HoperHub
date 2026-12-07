# Dữ liệu demo Hoper Hub

Bộ seed đầy đủ mô phỏng hành trình từ đăng ký học thử, ghi danh, xếp lớp và điểm danh đến thu học phí. Tất cả hồ sơ tạo mới là giả lập, dùng email `example.test`. Script ghi qua `mysql2`, không gửi email, không gọi cổng thanh toán và không sửa schema.

## Chạy tại local

1. Xác minh `HOPER_DATABASE_URL` trong cấu hình local trỏ qua loopback vào schema `hoper_dev` hoặc `hoper_test` cách ly. Kiểm tra số hàng và nguồn dữ liệu hiện có. Chỉ xác nhận đích nếu toàn bộ dữ liệu là giả lập. Giữ kết nối và CA theo cấu hình hiện có.
2. Trên schema local mới, dùng `npm run db:migrate` để áp dụng migration 001–007 và `npm run db:seed` để tạo các tài khoản nền. Bộ seed đầy đủ cần `ceo@example.test` và `admissions@example.test` đang hoạt động. Mật khẩu demo lấy từ `HOPER_DEV_PASSWORD` trong cấu hình local và băm bằng hàm của ứng dụng.
3. Từ gốc repo, xác nhận đúng tên schema và chạy hai lần. Ví dụ PowerShell với đích `hoper_dev`:

```powershell
$env:HOPER_FULL_DEMO_SCHEMA = 'hoper_dev'
npm.cmd run db:seed:full-demo
npm.cmd run db:seed:full-demo
npm.cmd test
```

Khi chạy lần hai trên bộ dữ liệu vừa tạo, `created` phải là `{}` và `before` phải bằng `after`. Script kiểm tra loopback, tên schema thực, trạng thái khóa ngoại, tập migration và email hiện có. Nếu dữ liệu chưa xác minh hoặc có dữ liệu dùng chung, dừng trước bước xác nhận schema. Không lưu mật khẩu trong lệnh hoặc log.

Script cố định các UUID theo nhóm fixture, khóa cùng các miền học vụ/tài chính và ghi trong một giao dịch. Bản ghi đã tồn tại được giữ nguyên. Nếu dữ liệu chỉnh sửa xung đột với kiểm tra liên kết thì lệnh báo lỗi và rollback các bản ghi vừa thêm. Lịch và số liệu theo ngày lấy mốc Việt Nam từ ngày xuất bản của chương trình `full-demo-1` lúc seed lần đầu. Chạy lại không dời lịch hoặc kỳ hóa đơn theo ngày hiện tại.

## Dữ liệu và độ phủ

Đã chạy trên MySQL 8.4.13 local, schema `hoper_dev`, mốc 03/12/2026. MySQL có 36 bảng với 58 cột tham chiếu khóa ngoại. Bảng dưới liệt kê số hàng trước và sau lần chạy đầu trên schema đã có bộ demo nhỏ.

| Bảng | Trước → sau |
|---|---:|
| `programs` | 1 → 3 |
| `levels` | 1 → 9 |
| `users` | 4 → 13 |
| `teachers` | 2 → 10 |
| `teacher_availability` | 0 → 49 |
| `students`, `guardians`, `student_guardians`, `student_guardian_events` | 10 → 40 mỗi bảng |
| `leads` | 0 → 20 |
| `lead_events` | 0 → 98 |
| `trials` | 0 → 11 |
| `lead_people` | 0 → 3 |
| `classes` | 2 → 12 |
| `enrollments`, `memberships` | 10 → 41 mỗi bảng |
| `teacher_assignments` | 2 → 12 |
| `class_schedules` | 0 → 10 |
| `class_sessions` | 0 → 38 |
| `attendance` | 0 → 60 |
| `lesson_notes` | 0 → 20 |
| `academic_events` | 12 → 93 |
| `tuition_plans` | 0 → 4 |
| `invoices`, `invoice_items` | 0 → 12 mỗi bảng |
| `payments` | 0 → 10 |
| `payment_allocations` | 0 → 9 |
| `finance_events` | 0 → 65 |

- 30 hồ sơ mới gồm 15 học sinh, 10 sinh viên và 5 người đi làm theo độ tuổi giả lập. Học sinh có phụ huynh. Hồ sơ người lớn có người liên hệ khẩn cấp. Có lượt học đang diễn ra, hoàn tất và đã rút. Một học viên có hai lượt ghi danh liên tiếp ở hai chương trình, dùng cùng một UUID.
- 8 giáo viên mẫu, gồm 7 đang hoạt động và 1 đã lưu trữ với tài khoản khóa. 10 lớp có phân công và lịch, gồm 1 lớp đã lưu trữ. Có 20 buổi hoàn tất, 15 buổi theo lịch và 3 buổi đã hủy.
- CRM có cả bảy trạng thái yêu cầu. Ba lead đã học thử hoàn tất và được liên kết tới học viên, người giám hộ và ghi danh. Trong đó có một lead nguồn website với lịch sử chuyển đổi.
- Mỗi trạng thái hóa đơn chưa thanh toán, trả một phần, đã trả đủ và quá hạn có ba ví dụ. Một hóa đơn được tất toán bằng hai khoản đã xác nhận. Một khoản thu chưa xác nhận được giữ ngoài phân bổ và số thực thu. Giá trị tiền ghi bằng chuỗi decimal vào cột `DECIMAL(18,2)`; USD và VND được kiểm tra riêng.
- Tài khoản mới dùng `full-demo-teacher-01@example.test` đến `full-demo-teacher-08@example.test` và `full-demo-finance@example.test`. Tài khoản giáo viên số 08 bị khóa theo fixture.

### Các bảng giữ nguyên

| Bảng | Trước → sau | Nguồn |
|---|---:|---|
| `roles` | 6 → 6 | Migration cấp vai trò. Quyền nằm trong mã RBAC. |
| `academic_lock`, `finance_lock` | 1 → 1 mỗi bảng | Hàng khóa do migration tạo. |
| `schema_migrations` | 7 → 7 | Ledger của lệnh migration. |
| `login_sessions` | 16 → 16 | Chỉ login tạo phiên. |
| `identity_audit` | 0 → 0 | Dành cho thay đổi vai trò/trạng thái do người dùng thực hiện. |
| `academic_requests`, `finance_requests` | 0 → 0 mỗi bảng | Cache chống gửi lặp do API quản lý. |

## Đối chiếu thiết kế và xác minh

Không tìm thấy PRD gốc đã duyệt và `14_ID_AND_LEARNER_LIFECYCLE_POLICY.md` trong workspace. Đã đối chiếu chỉ mục, kế hoạch, truy vết yêu cầu và thiết kế DB/API/RBAC với migration 001–007 và schema local. Các bảng dùng UUID cho học viên, giáo viên, lớp và ghi danh, chưa có trường mã `LR00001`, `TR001`, `A1001` hoặc mã ghi danh theo lớp. Có bảng lịch sử xếp lớp `memberships` và trạng thái ghi danh `active`, `completed`, `withdrawn`. Chưa có trạng thái pause riêng hoặc lịch sử phân loại học sinh/sinh viên/người đi làm. Bộ seed vì vậy chỉ minh họa nhóm tuổi và bảo toàn lịch sử ghi danh, không giả lập cột phân loại hay sinh mã nghiệp vụ chưa triển khai.

Kiểm tra trong giao dịch gồm liên kết phụ huynh, lớp và giáo viên hợp lệ, chuyển lớp, chuyển đổi CRM, xung đột lịch, điểm danh khớp danh sách theo ngày buổi học, tổng dòng hóa đơn, xác nhận và phân bổ cùng tiền tệ, giới hạn số dư. Kiểm tra ở bước seed xác nhận danh sách và số hàng tăng đúng theo số insert. Sau khi đăng nhập bằng tài khoản quản lý demo, có thể đối chiếu các phần Tuyển sinh, Học vụ và Tài chính tại `/hub/reports`.

`npm test` đạt 10/10. Bài kiểm thử fixture xác nhận chạy lại giữ nguyên bản ghi đã chỉnh sửa. Kiểm tra API `GET /api/v2/dashboard?from=2026-11-01&to=2026-12-03` bằng tài khoản quản lý trên MySQL local trả 20 lead, 3 chuyển đổi, 11 lớp đang hoạt động và 35 học viên đang học (gồm dữ liệu demo trước đó). Thực thu là 6.600.000 VND và 165,00 USD. Công nợ là 12.600.000 VND và 315,00 USD. Khoản chưa xác nhận không nằm trong thực thu.
