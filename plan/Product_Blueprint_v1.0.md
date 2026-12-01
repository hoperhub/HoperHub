# HOPER HUB — PRODUCT & SYSTEM BLUEPRINT

> **Phiên bản:** 1.0  
> **Ngày biên soạn:** 01/12/2026  
> **Trạng thái:** Đề xuất thiết kế — cần xác nhận trước khi triển khai  
> **Sản phẩm:** Hoper Hub — Hệ thống quản lý, vận hành và tự động hóa Hoper English  
> **Đối tượng đọc:** Founder, Academic Director, nhân sự vận hành, kỹ sư phát triển, QA  
> **Công nghệ định hướng:** Next.js · NestJS · MySQL · TypeScript

---

## 0. Cách sử dụng tài liệu

Tài liệu này là **product blueprint** nhằm thống nhất **Hoper Hub cần làm gì**, **dữ liệu liên kết ra sao**, **ai có quyền làm gì**, **quy trình nào nên tự động hóa**, và **đội phát triển nên triển khai theo thứ tự nào**.

Đây **chưa phải đặc tả kỹ thuật cuối cùng**. Các mục được đánh dấu:

- **[BRAND]**: nội dung rút từ tài liệu *Hoper English Brand Strategy* (23 trang, người dùng cung cấp).
- **[BUSINESS — cần xác nhận]**: quy tắc kinh doanh/ủy quyền phải được Rio và Sandy quyết định trước khi lập trình.
- **[DESIGN]**: đề xuất thiết kế sản phẩm, kiến trúc hoặc kỹ thuật; có thể thay đổi sau nghiên cứu và thử nghiệm.
- **P0 / P1 / P2**: thứ tự ưu tiên sản phẩm, không phải cam kết triển khai tất cả ngay.

**Các quyết định phải ưu tiên từ Brand Strategy:**

1. **[BRAND]** Tagline chính: **Learn with Hope. Grow with Confidence.**; thông điệp hỗ trợ: **Speak to the World.**
2. **[BRAND]** Hoper phục vụ trọng tâm **beginner-level teenagers and young learners**; vừa phát triển tiếng Anh, vừa phát triển sự tự tin, trách nhiệm và năng lực tự học.
3. **[BRAND]** **HOPER Growth Method** gồm Have Fun · Own Your Learning · Practice with Purpose · Express Yourself · Rise and Grow.
4. **[BRAND]** Student Journey: **Discover → Build → Express → Thrive**; đây là khung phát triển, **không phải lộ trình thời gian cố định**.
5. **[BRAND]** Signature experience: **3 buổi/tuần × 60 phút/buổi**, **1 buổi coaching cá nhân/tháng**, **Hoper Challenge Club hằng tháng**, **theo dõi tiến bộ và báo cáo phụ huynh hằng tháng**.
6. **[BRAND]** Growth Passport theo dõi năng lực học thuật, thói quen học tập, phát triển cá nhân và thành tích/cột mốc.
7. **[BRAND]** Nhóm ghi nhận thành tích: **Brave to Try**, **Growing Star**, **Hoper Champion**.
8. **[BRAND]** Sandy được giới thiệu là **Co-founder & Academic Lead** trong tài liệu; chức danh **Academic Director** được sử dụng trong nội dung giới thiệu do nhóm soạn. Phạm vi quyền phê duyệt cần chốt bằng quy chế nội bộ.

> **Lưu ý phiên bản:** Một số bản thảo cũ nêu 3 buổi × 90 phút. Theo *Brand Strategy* cập nhật, **mặc định 3 × 60 phút**. Hệ thống vẫn cho phép các chương trình khác có thời lượng riêng.

---

## 1. Executive summary

### 1.1. Định nghĩa sản phẩm

**Hoper Hub** là nền tảng nội bộ quản lý vòng đời hoạt động của Hoper English:

```text
Marketing → Leads → Consultation → Trial → Enrollment → Classes
                                          ↓            ↓
                                      Finance     Attendance
                                          ↓            ↓
                                      Payments    Assessment
                                                        ↓
                                              Coaching / Passport
                                                        ↓
                                                Parent Reports
                                                        ↓
                                              Retention / Referral
```

Hệ thống liên kết **con người**, **lớp học**, **học phí**, **nội dung học thuật**, **công việc đội nhóm**, **hoạt động marketing**, **media** và **dữ liệu ra quyết định**.

### 1.2. Mục tiêu

| ID | Mục tiêu | Chỉ báo đánh giá đề xuất |
|---|---|---|
| G01 | Giảm nhập dữ liệu nhiều lần | Lead chuyển thành Student/Enrollment mà không phải gõ lại hồ sơ |
| G02 | Nắm được tình trạng học viên | Có hồ sơ thống nhất, lịch sử lớp, attendance, assessment, coaching |
| G03 | Vận hành lớp minh bạch | Theo dõi lịch dạy, thay đổi lịch, điểm danh, giáo án |
| G04 | Kiểm soát tài chính | Theo dõi số phải thu/đã thu/công nợ/chi phí/thù lao |
| G05 | Bảo đảm tiêu chuẩn học thuật | Theo dõi coaching, tiến bộ và parent reports theo kỳ |
| G06 | Hợp nhất marketing & tuyển sinh | Liên kết Campaign → Lead → Enrollment |
| G07 | Phối hợp media thuận tiện | Brief → Script → Production → Review → Published |
| G08 | Giảm thao tác lặp lại | Quy trình nhắc việc, tạo nháp, tổng hợp định kỳ, có nhật ký |
| G09 | Ra quyết định dựa trên dữ liệu | Dashboard theo vai trò và số liệu có định nghĩa rõ ràng |

### 1.3. Phạm vi sản phẩm

- **In scope — MVP:** Identity/RBAC, CRM, học viên & phụ huynh, lớp/lịch/điểm danh, teacher workspace, học phí/thanh toán/chi phí cơ bản, dashboard, notifications và audit logs.
- **In scope — sau MVP:** Assessment, coaching, Growth Passport, parent report, teacher payroll, media/marketing, task/project, automation nâng cao, analytics.
- **Out of scope — ban đầu:** LMS toàn diện, hệ thống họp video tự phát triển, cổng thanh toán phức tạp, phần mềm kế toán đầy đủ, hệ thống AI tự đánh giá trẻ em không có kiểm duyệt, student/parent self-service portal đầy đủ.

---

## 2. Người dùng và cấu trúc trách nhiệm

### 2.1. Vai trò nghiệp vụ

| Role | Người dùng điển hình | Mục đích |
|---|---|---|
| Founder / Executive | Rio (**vai trò CEO là đề xuất, chưa chốt**) | Điều phối kinh doanh, vận hành, tăng trưởng, ngân sách |
| Academic Director | Sandy | Chương trình, giáo viên, chất lượng, học thuật |
| Admissions / Student Officer | Nhân sự tuyển sinh/chăm sóc | CRM, học thử, onboarding, liên lạc phụ huynh |
| Teacher | Giáo viên nội bộ/đối tác | Lịch dạy, điểm danh, lesson records, assessment |
| Finance Officer | Nhân sự tài chính / người kiêm nhiệm | Hóa đơn, thu/chi, đối soát, lương nháp |
| Media Collaborator | Nhân sự thiết kế/video | Script, assets, bản dựng, phản hồi, lịch đăng |
| System Administrator | Người quản trị kỹ thuật | Cấu hình, quyền, tích hợp, giám sát an toàn |
| Student / Guardian (future) | Học viên/phụ huynh | Chỉ truy cập hồ sơ và thông tin được cấp quyền |

**[BUSINESS — cần xác nhận]** Một người có thể kiêm nhiều role. Chức danh không tự tạo ra quyền sở hữu, quyền duyệt tiền hoặc quyền xem mọi dữ liệu.

### 2.2. Ma trận quyền tổng quan

Ký hiệu: **M** = quản lý/phê duyệt; **E** = tạo/sửa trong phạm vi; **V** = xem theo phạm vi; **—** = không cấp mặc định.

| Module | Founder | Academic Director | Admissions | Teacher | Finance | Media |
|---|---|---|---|---|---|---|
| CRM & admissions | M | V hạn chế | E | — | V hóa đơn liên quan | — |
| Students & parents | M | E học thuật | E hành chính | V lớp được phân công | V thông tin thanh toán | — |
| Classes & schedule | M | M | E lịch hành chính | E attendance buổi của mình | V phục vụ tính lương | — |
| Assessments / coaching | V/M chính sách | M | V theo nhu cầu | E học viên được phân công | — | — |
| Invoices / payments | M | V hạn chế khi cần | V công nợ phục vụ chăm sóc | — | E/M theo ủy quyền | — |
| Expenses / payroll | M | V/xác nhận buổi dạy | — | V phiếu lương của mình (future) | E | — |
| Marketing | M | V/đóng góp nội dung | E lead attribution | — | V ngân sách | E nội dung được phân công |
| Media Studio | M duyệt | E duyệt học thuật | V theo phân công | V theo phân công | — | E theo phân công |
| Projects / tasks | M | E | E | E việc của mình | E việc của mình | E việc của mình |
| Users / roles | M theo quy chế | — | — | — | — | — |
| System / audit | V theo quyền | V học thuật | — | — | V tài chính | — |

**[DESIGN]** Bắt buộc kiểm tra **quyền ở backend + phạm vi bản ghi**; không chỉ ẩn menu trên frontend. Các quyền phê duyệt cụ thể cần tách granular permissions (`finance.invoice.approve`, `payroll.approve`, `media.publish`, ...).

---

## 3. Module map và mức ưu tiên

| Mã | Module | Ưu tiên | Kết quả tối thiểu |
|---|---|---|---|
| MOD-01 | CRM & Admissions | P0 | Quản lý lead → tư vấn → học thử → đăng ký |
| MOD-02 | Student & Parent Management | P0 | Hồ sơ học viên/phụ huynh và vòng đời đăng ký |
| MOD-03 | Class & Schedule Management | P0 | Lớp, lịch lặp, buổi học, điểm danh |
| MOD-04 | Teacher & Academic Management | P0 (phần nền) / P1 (nâng cao) | Phân công, teacher workspace, hồ sơ và đánh giá |
| MOD-05 | Finance Management | P0 (thu học phí) / P1 (payroll/báo cáo) | Invoice, payment, expenses, công nợ |
| MOD-06 | Marketing & Growth | P1 | Campaign, attribution, funnel |
| MOD-07 | Media Studio | P1, có thể làm sớm nếu cần | Content pipeline, review, calendar |
| MOD-08 | Operations & Team Workspace | P1 | Project, task, SOP, approvals |
| MOD-09 | Analytics & Executive Dashboard | P0 cơ bản / P1 nâng cao | Bảng theo dõi theo vai trò |
| MOD-10 | Automation & Notifications | P0 cơ bản / P1–P2 nâng cao | Nhắc việc, batch jobs, tự động có kiểm soát |

---

## 4. Đặc tả chức năng chi tiết

### 4.1. MOD-01 — CRM & Admissions [P0]

**Mục tiêu:** Quản lý toàn bộ quá trình tuyển sinh, không mất thông tin khách hàng, không bỏ sót follow-up.

**Entities chính:** `lead`, `lead_source`, `lead_activity`, `lead_assignment`, `trial_booking`, `trial_assessment`, `enrollment`.

**Chức năng:**

1. Danh sách lead: tìm kiếm, lọc theo trạng thái, nguồn, người phụ trách, ngày tạo.
2. Tạo lead thủ công và từ form website (API + kiểm tra spam).
3. Pipeline có thể cấu hình; trạng thái khởi tạo đề xuất: `NEW`, `CONTACTED`, `QUALIFIED`, `TRIAL_SCHEDULED`, `TRIAL_COMPLETED`, `ENROLLED`, `LOST`.
4. Ghi nhận call, tin nhắn, tư vấn, notes, lịch follow-up.
5. Quản lý trial: thời gian, giáo viên, lớp học thử, link Zoom, trạng thái, kết quả.
6. Ghi nhận mức độ phù hợp chương trình, trình độ dự kiến, nhu cầu học.
7. Chuyển lead thành Student/Guardian/Enrollment theo bước xác nhận.
8. Gắn campaign/source; lưu nguồn gốc từ đầu, không ghi đè lịch sử attribution tùy tiện.
9. Phát hiện lead trùng theo số điện thoại/email với cơ chế xử lý trùng rõ ràng.
10. Dashboard: lead mới, chưa liên hệ, trial sắp diễn ra, conversion theo nguồn.

**Business rules cần chốt:**

- Ai được sửa source và owner của lead?
- Thế nào là `ENROLLED`: đã xếp lớp hay đã xác nhận học phí?
- Có cho phép một lead đại diện cho nhiều con? (Đề xuất: có, qua Guardian và nhiều Student.)
- Cách xử lý đơn đăng ký không đủ thông tin và đồng ý liên hệ?

**Acceptance criteria:** Tạo lead → đặt trial → lưu kết quả → tạo enrollment thành công, không mất lịch sử tư vấn; role không phù hợp không truy cập dữ liệu liên hệ.

### 4.2. MOD-02 — Students, Parents & Lifecycle [P0]

**Mục tiêu:** Có một hồ sơ học viên đáng tin cậy, không bị phân mảnh giữa CRM, lớp học và tài chính.

**Chức năng:**

1. Student profile: họ tên, ngày sinh/nhóm tuổi khi cần, mã học viên, tình trạng học.
2. Guardian profile: liên hệ, quan hệ với học viên; nhiều guardian cho một student nếu phù hợp.
3. Hồ sơ mục tiêu, trình độ, nhóm chương trình, nhu cầu hỗ trợ học tập.
4. Enrollment history: nhập học, chuyển lớp, tạm nghỉ, hoàn thành, rút học.
5. Class membership theo khoảng thời gian hiệu lực.
6. Attendance và learning timeline thống nhất.
7. Hỗ trợ học viên: tickets, notes, next actions, người phụ trách.
8. Tìm kiếm, lọc theo lớp, giáo viên, trạng thái, kỳ nhập học.
9. Tài liệu có quyền truy cập hạn chế; nhật ký cập nhật thông tin nhạy cảm.
10. P1: Growth Passport, achievement, parent report.

**Student status đề xuất:** `PROSPECT`, `ACTIVE`, `PAUSED`, `COMPLETED`, `WITHDRAWN`, `ARCHIVED`.

**Không đồng nhất:** `student` (hồ sơ học tập) **khác** `user` (tài khoản đăng nhập). Học viên nhỏ tuổi không bắt buộc phải có user account.

### 4.3. MOD-03 — Class, Schedule & Attendance [P0]

**Mục tiêu:** Quản lý mô hình online 1:1 và nhóm, lịch lặp, từng buổi học riêng lẻ và thay đổi thực tế.

**Chức năng:**

1. Course & level catalog: tên chương trình, mô tả, mục tiêu, thời lượng chuẩn.
2. Class: loại `GROUP` / `ONE_TO_ONE`, mã lớp, trình độ, giáo viên chính, giới hạn học viên.
3. Recurring schedule: các thứ trong tuần, giờ bắt đầu, thời lượng, múi giờ (Asia/Ho_Chi_Minh mặc định, cho phép khác theo lớp).
4. Sinh `class_session` theo cửa sổ thời gian hữu hạn; tránh sinh vô hạn.
5. Teacher assignment cho từng class/session, có thể phân công giáo viên thay thế.
6. Zoom meeting URL hoặc meeting metadata, tránh công khai thông tin truy cập.
7. Session status: `SCHEDULED`, `COMPLETED`, `CANCELLED`, `RESCHEDULED`.
8. Attendance: `PRESENT`, `ABSENT`, `LATE`, `EXCUSED`; có người nhập và thời điểm chỉnh sửa.
9. Lesson record: chủ đề, mục tiêu, nội dung, homework, notes.
10. Reschedule/make-up: liên kết buổi gốc và buổi bù để tránh nhân đôi attendance/payroll.
11. Conflict detection: giáo viên hoặc phòng/lớp bị xếp trùng giờ.
12. Dashboard: lịch hôm nay, buổi chờ điểm danh, buổi bị hủy, học viên vắng nhiều lần.

**[BRAND]** Mẫu lớp chuẩn: 3 buổi/tuần × 60 phút. **[DESIGN]** Thời lượng phải cấu hình được theo Course/Class/Session vì Hoper có thể mở chương trình khác.

**Quy tắc bắt buộc:** Trạng thái `COMPLETED` không nên tự động suy ra học viên đã có mặt; điểm danh là bản ghi độc lập.

### 4.4. MOD-04 — Teacher & Academic Management [P0 / P1]

**Mục tiêu:** Sandy giám sát chất lượng học thuật; giáo viên có giao diện riêng để làm việc thuận tiện.

**P0:**

1. Teacher profile: chuyên môn, kỹ năng, hợp đồng tham chiếu, trạng thái.
2. Availability và ngày nghỉ.
3. Class/Session assignment và lịch dạy cá nhân.
4. Teacher dashboard: lịch hôm nay, điểm danh chưa hoàn thành, lớp được giao.
5. Lesson log và cập nhật homework.
6. Quyền chỉ đọc học viên thuộc lớp được phân công.

**P1:**

7. Lesson plan templates theo chuẩn Hoper.
8. Lesson observation và review.
9. Student assessment theo kỹ năng, có rubric.
10. Academic alerts: chậm điểm danh, thiếu đánh giá/coaching, thiếu giáo án.
11. Teacher coaching & professional development.
12. Teacher performance theo chất lượng nhiều chiều, không chỉ xếp hạng số học viên.
13. Teaching hours / eligible sessions cho payroll.

**[BRAND]** Chuẩn tiết 60 phút gợi ý: 5′ Warm-up & Review; 10′ Vocabulary/Language Focus; 15′ Guided Learning & Practice; 15′ Interactive Learning; 10′ Speaking; 5′ Review & Homework. Tránh giải thích quá dài; có mục tiêu học tập rõ ràng; khuyến khích tham gia; phản hồi mang tính xây dựng.

### 4.5. MOD-05 — Finance [P0 / P1]

**Mục tiêu:** Theo dõi học phí hàng tháng, số phải thu, số đã thu, chi phí và thù lao, không nhầm dòng tiền với lợi nhuận.

**P0:**

1. `tuition_plan`: chương trình, loại lớp, mức thu, tiền tệ, kỳ tính phí, thời gian hiệu lực.
2. Tạo invoice theo enrollment và kỳ tháng; cho phép draft → issued → paid/partial/overdue/cancelled.
3. `invoice_item` ghi rõ thành phần tiền học, ưu đãi, điều chỉnh.
4. Ghi nhận payment và chứng từ; thanh toán một phần/nhiều lần.
5. Đối soát: invoice balance = invoice amount − payment allocations − approved credits.
6. Lịch sử điều chỉnh, giảm giá, miễn giảm, hoàn tiền.
7. Theo dõi receivables (công nợ) và ngày đến hạn.
8. Expenses và danh mục chi phí: giáo viên, marketing, hạ tầng, vận hành…
9. Báo cáo cơ bản: billed, collected, outstanding, expenses, cash in/out.
10. Phê duyệt theo vai trò đối với giảm giá lớn, hoàn tiền, hủy chứng từ.

**P1:**

11. Teacher contracts/rate rules: theo buổi, giờ hoặc mức cố định tùy thỏa thuận.
12. Payroll period hàng tháng; lấy nguồn từ các session đủ điều kiện; tạo draft.
13. Sandy/Academic xác thực dữ liệu buổi dạy; người có thẩm quyền phê duyệt chi.
14. Payroll payment records và lịch sử điều chỉnh.
15. Multi-currency: lưu `original_amount`, `currency`, `exchange_rate_snapshot`, `base_amount` khi cần quy đổi; không tự quy USD/VND theo tỷ giá hiện tại cho giao dịch quá khứ.
16. P&L/reporting dựa trên **quy tắc ghi nhận doanh thu và chi phí đã thống nhất**, không lấy tiền thu thuần làm lợi nhuận.

**Phân biệt bắt buộc:**

- Invoice: khoản **phải thu**.
- Payment: khoản **đã nhận tiền**.
- Revenue: doanh thu được ghi nhận theo chính sách đã duyệt.
- Expense: khoản chi phí phát sinh.
- Payroll: nghĩa vụ trả thù lao và trạng thái duyệt/chi.
- Profit: số liệu sau khi ghi nhận đầy đủ chi phí liên quan, có kỳ tính và định nghĩa rõ ràng.

**[BUSINESS — cần xác nhận]:** chính sách học giữa tháng, học bù/hủy, bảo lưu, refund, chiết khấu, thuế/chứng từ, tiền tệ và quy tắc xác định lợi nhuận. Không mã hóa các giả định này như chân lý.

### 4.6. MOD-06 — Marketing & Growth [P1]

1. Campaign: tên, kênh, mục tiêu, ngân sách, owner, khoảng thời gian.
2. Liên kết lead với nguồn/campaign/UTM (nếu có).
3. Marketing funnel: visitors (nếu có dữ liệu) → leads → trial → enrolled.
4. Campaign expenses và attribution theo kỳ.
5. Referral programme (giới thiệu học viên) và kiểm soát ưu đãi.
6. Landing page registration integration.
7. Content performance metadata và liên kết với Media Studio.
8. Dashboard conversion, CAC có định nghĩa rõ, nguồn hiệu quả.
9. Survey/feedback phục vụ cải tiến trải nghiệm.

**Tránh:** Đưa ra ROI/CAC khi thiếu chi phí hoặc attribution đáng tin cậy; phải hiển thị tình trạng dữ liệu thiếu.

### 4.7. MOD-07 — Media Studio [P1; linh hoạt triển khai sớm]

1. Content idea board.
2. Content brief: mục tiêu, đối tượng, thông điệp, kênh, deadline.
3. Script và version history.
4. Workflow: `IDEA → SCRIPT → IN_PRODUCTION → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHED`; có `REWORK`, `CANCELLED`.
5. Asset links: Google Drive/Canva/CapCut; lưu metadata, không đẩy video nặng vào DB.
6. Review: comment theo version, reviewer, quyết định duyệt.
7. Content calendar: List, Kanban, Calendar.
8. Assignment: người viết script, designer/editor, người duyệt.
9. Brand asset library: logo, màu, font guideline, template, quyền sử dụng.
10. Published URL, thời gian đăng, engagement/lead khi tích hợp dữ liệu.

**Ví dụ phân công:** Sandy phụ trách accuracy của nội dung học thuật; Rio duyệt thương hiệu/marketing; Julia hoặc media collaborator sản xuất theo brief. Vai trò thực tế cần được hai bên xác nhận.

### 4.8. MOD-08 — Operations & Team Workspace [P1]

1. Projects, milestones, tasks, subtasks, checklist.
2. Kanban/List/Calendar, tìm kiếm, filter theo owner/priority/deadline.
3. Task assignment nhiều người, comment, attachment links.
4. Meeting notes, decisions, action items.
5. SOP Library: tuyển sinh, học thử, mở lớp, đổi lịch, thu phí, xử lý khiếu nại.
6. Approval requests: đề xuất chi, công bố nội dung, thay đổi chương trình.
7. Internal announcements và quyền truy cập theo team.
8. Activity stream có tác giả, thời gian và tham chiếu đối tượng.

### 4.9. MOD-09 — Analytics & Dashboards [P0 cơ bản / P1 nâng cao]

**Founder:** Active students, enrollments, leads, conversion, billed/collected/outstanding, operating expenses, retention, workload.

**Academic Director:** Active classes, attendance issues, assessment completion, coaching due, teaching quality actions.

**Admissions:** New/uncontacted leads, follow-ups today, trial outcomes, conversion by owner/source.

**Finance:** Issued/overdue invoices, collections, pending expenses, payroll approvals.

**Media:** Contents in production/review, overdue deliverables, publishing cadence.

**Teacher:** Today's sessions, upcoming lessons, attendance/lesson logs pending.

**KPI definitions (đề xuất):**

| KPI | Công thức / ý nghĩa | Lưu ý |
|---|---|---|
| Active Students | Số student có enrollment đang hiệu lực tại ngày tham chiếu | Không đếm trùng học viên có nhiều lớp |
| Trial Conversion | Enrollments từ trial / số trial hoàn thành đủ điều kiện | Phải thống nhất cửa sổ thời gian |
| Enrollment Conversion | Lead đã enroll / Lead đủ điều kiện trong cohort | Không trộn cohorts |
| Attendance Rate | Số lượt Present / tổng lượt điểm danh đủ điều kiện | Quy định xử lý Late/Excused |
| Receivables | Số còn phải thu từ invoice phát hành | Trừ allocations/credit đúng chính sách |
| Collection Rate | Số tiền thu phân bổ / số tiền đến hạn trong kỳ | Đặt cùng kỳ và phạm vi |
| Teacher Workload | Tổng số session/giờ được phân công | Không đồng nghĩa với số giờ đủ điều kiện trả lương |
| Parent Report Coverage | Số hồ sơ đủ điều kiện đã gửi report / tổng hồ sơ đủ điều kiện | Chỉ tính học viên thuộc phạm vi |
| CAC (khi đủ dữ liệu) | Chi phí marketing + sales được quy thuộc / số khách hàng mới từ cohort | Đừng tính khi nguồn chưa đáng tin cậy |
| Retention | Số học viên trong cohort tiếp tục học / số học viên trong cohort đầu kỳ | Quy định tạm nghỉ/chuyển khóa |

### 4.10. MOD-10 — Automation & Notifications [P0 cơ bản / P1–P2]

**Thiết kế sự kiện:** `Trigger → Condition → Action`, với log theo lần chạy, trạng thái và khả năng retry.

**P0:** Nhắc follow-up, thông báo lead mới, lịch học sắp tới, nhắc điểm danh, invoice đến hạn, thông báo cho người được giao task.

**P1:** Tạo invoice định kỳ theo enrollment; tạo draft parent report; nhắc coaching; tạo draft payroll; quy trình media review.

**P2:** Rule builder, multi-channel connectors, analytics nâng cao, AI-assisted drafting có duyệt của con người.

**Nguyên tắc kỹ thuật:**

- Idempotency: cùng một sự kiện không được phát sinh hai invoice/hai thông báo giống nhau một cách ngoài ý muốn.
- Retries có giới hạn, backoff và dead-letter/failure queue.
- Mỗi job ghi log: đối tượng, trigger, thời điểm, trạng thái, lý do lỗi.
- Có `dry-run`/preview cho batch tài chính và report.
- Cho phép tắt automation và xử lý thủ công khi tích hợp ngoài lỗi.
- Không tự động gửi báo cáo học thuật nhạy cảm khi chưa được giáo viên/người có quyền duyệt.

---

## 5. Sáu quy trình xuyên bộ phận

### WF-01 — Lead đến học viên chính thức

```mermaid
flowchart TD
  A[Website / Facebook / Manual Lead] --> B[Lead Created]
  B --> C[Assigned to Admissions]
  C --> D[Consultation]
  D --> E[Trial Booking]
  E --> F[Teacher Trial Assessment]
  F --> G{Guardian confirms enrollment?}
  G -- No --> H[Follow-up / Lost reason]
  G -- Yes --> I[Student + Guardian + Enrollment]
  I --> J[Class Assignment]
  I --> K[Invoice Issued]
  K --> L[Payment & Reconciliation]
  J --> M[Onboarding]
  L --> M
```

**Các điều kiện quan trọng:**

- Lead trùng: gợi ý hợp nhất, không tự động xóa dữ liệu.
- Student/Guardian có thể tồn tại trước đó: liên kết bản ghi, không tạo trùng.
- Invoice chỉ phát hành sau khi thông tin enrollment và chính sách học phí hợp lệ.
- Trạng thái đăng ký và trạng thái thanh toán phải độc lập.
- Khi chuyển đổi, giữ `source_campaign_id` và lịch sử tư vấn.

### WF-02 — Vận hành một buổi học

```text
Recurring Schedule
    ↓
Create Class Session
    ↓
Send authorized reminders
    ↓
Teacher conducts lesson
    ↓
Attendance + Lesson Log
    ↓
Session completion / academic review
    ↓
Learning history + payroll-eligible check
```

**Edge cases:** hủy, đổi lịch, học bù, thay giáo viên, học viên đến muộn, điểm danh bổ sung, mất kết nối Zoom, chênh lệch múi giờ. Mỗi trường hợp cần audit trail.

### WF-03 — Assessment → Coaching → Parent Report

```text
Classroom evidence + Monthly Assessment
                 ↓
Draft Learning Progress
                 ↓
Monthly Personal Coaching
                 ↓
Set Next Learning Goals
                 ↓
Update Growth Passport
                 ↓
Draft Parent Progress Report
                 ↓
Teacher / Academic Review
                 ↓
Guardian receives report
```

**[BRAND]** Hoper cần thể hiện sự tiến bộ trong kỹ năng tiếng Anh **và** tự tin/thói quen/trách nhiệm, tránh biến phát triển cá nhân thành thang điểm so sánh giữa trẻ em.

### WF-04 — Teacher payroll hàng tháng

```text
Completed sessions + contractual pay rules
                    ↓
     Validate eligible teaching units
                    ↓
            Draft payroll
                    ↓
       Academic confirmation
                    ↓
          Finance review
                    ↓
        Authorized approval
                    ↓
         Payment recorded
```

**Không tự động phê duyệt:** thù lao liên quan session bị hủy/đổi lịch/học bù hoặc có tranh chấp.

### WF-05 — Marketing đến doanh thu

```text
Campaign → Content / Referral / Ads → Lead
                                    ↓
                                Trial / Enrollment
                                    ↓
                               Invoice / Payment
                                    ↓
                               Campaign Analytics
```

**Ví dụ minh họa:** Video Facebook → 20 leads → 5 enrollments. Đây chỉ là dữ liệu giả định để giải thích luồng, không phải thành tích thực tế của Hoper.

### WF-06 — Media production

```text
Idea → Brief → Script → Production → Review ──┐
                                ↑             │
                                └── Rework ───┘
                                              ↓
                                           Approved
                                              ↓
                                        Scheduled
                                              ↓
                                         Published
```

**Quy tắc:** Không tự động publish nếu chưa có quyền, chưa được phê duyệt hoặc thiếu bằng chứng về quyền sử dụng hình ảnh học viên.

---

## 6. Automation matrix

| ID | Trigger | Condition | Action | Duyệt? | Mức |
|---|---|---|---|---|---|
| AUT-01 | Form website submitted | Valid + consent | Tạo lead + thông báo | Không | P0 |
| AUT-02 | Lead chưa liên hệ | Quá SLA cấu hình | Tạo reminder cho owner | Không | P0 |
| AUT-03 | Trial scheduled | Có teacher/time | Tạo calendar entry + xác nhận | Không | P0 |
| AUT-04 | Enrollment confirmed | Dữ liệu đầy đủ | Tạo hồ sơ và onboarding task | Có xác nhận enrollment | P0 |
| AUT-05 | Đầu kỳ thu phí | Active enrollment + plan | Tạo invoice draft | Có theo thiết lập | P1 |
| AUT-06 | Invoice near due | Chưa paid, consent/kênh hợp lệ | Gửi reminder phù hợp | Không nếu rule duyệt | P0/P1 |
| AUT-07 | Session upcoming | Chưa cancelled | Nhắc teacher/student | Không | P0 |
| AUT-08 | Session ended | Chưa attendance/log | Nhắc teacher | Không | P0 |
| AUT-09 | Attendance threshold crossed | Quy tắc vắng học được cấu hình | Tạo student-support task | Không | P1 |
| AUT-10 | Monthly assessment cycle | Student đủ điều kiện | Tạo assessment/coaching tasks | Không | P1 |
| AUT-11 | End of report period | Có evidence | Tổng hợp parent report draft | **Có** | P1 |
| AUT-12 | End of payroll period | Eligible sessions | Tạo payroll draft | **Có** | P1 |
| AUT-13 | Media submitted | Status = IN_REVIEW | Thông báo reviewer | Không | P1 |
| AUT-14 | Content approved | Có schedule/rights | Chuyển SCHEDULED | Publish vẫn cần quyền | P1 |
| AUT-15 | Expense submitted | Vượt quyền người tạo | Tạo approval request | **Có** | P1 |
| AUT-16 | Integration failed | Retry limit reached | Alert admin + manual fallback | Không | P1 |

**SLA và thresholds** là dữ liệu cấu hình (`settings`/`automation_rules`), không nên hard-code trong giao diện.

---

## 7. Cấu trúc dữ liệu (logical model)

### 7.1. Domain tables

| Domain | Tables / entities chính |
|---|---|
| Identity & Auth | `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `sessions` |
| CRM | `leads`, `lead_sources`, `lead_activities`, `trial_bookings`, `trial_assessments` |
| Students & Guardians | `students`, `guardians`, `student_guardians`, `enrollments`, `student_support_cases` |
| Program & Classes | `courses`, `classes`, `class_schedules`, `class_sessions`, `class_memberships`, `attendance`, `lesson_logs` |
| Teachers | `teachers`, `teacher_availability`, `teacher_assignments`, `teacher_rate_rules` |
| Academic | `learning_goals`, `assessments`, `assessment_scores`, `coaching_sessions`, `growth_records`, `achievements`, `parent_reports` |
| Finance | `tuition_plans`, `invoices`, `invoice_items`, `payments`, `payment_allocations`, `expenses`, `teacher_payrolls`, `teacher_payroll_items`, `refunds` |
| Marketing | `campaigns`, `campaign_costs`, `referrals`, `attribution_events` |
| Media | `content_ideas`, `content_items`, `content_versions`, `content_assets`, `content_reviews` |
| Operations | `projects`, `project_members`, `milestones`, `tasks`, `task_assignees`, `task_comments`, `approvals`, `sop_documents` |
| Platform | `notifications`, `automation_jobs`, `automation_runs`, `audit_logs`, `file_assets`, `settings` |

### 7.2. Những quan hệ nghiệp vụ quan trọng

```mermaid
erDiagram
  LEAD ||--o{ LEAD_ACTIVITY : has
  LEAD ||--o{ TRIAL_BOOKING : requests
  GUARDIAN ||--o{ STUDENT_GUARDIAN : linked
  STUDENT ||--o{ STUDENT_GUARDIAN : linked
  STUDENT ||--o{ ENROLLMENT : registers
  COURSE ||--o{ CLASS : offered_as
  CLASS ||--o{ CLASS_SESSION : has
  CLASS ||--o{ CLASS_MEMBERSHIP : includes
  STUDENT ||--o{ CLASS_MEMBERSHIP : attends
  STUDENT ||--o{ ATTENDANCE : recorded_for
  CLASS_SESSION ||--o{ ATTENDANCE : records
  TEACHER ||--o{ TEACHER_ASSIGNMENT : assigned
  CLASS_SESSION ||--o{ TEACHER_ASSIGNMENT : staffed_by
  ENROLLMENT ||--o{ INVOICE : billed_by
  INVOICE ||--o{ INVOICE_ITEM : contains
  INVOICE ||--o{ PAYMENT_ALLOCATION : applied_to
  PAYMENT ||--o{ PAYMENT_ALLOCATION : allocates
  STUDENT ||--o{ ASSESSMENT : assessed
  STUDENT ||--o{ COACHING_SESSION : coached
  STUDENT ||--o{ PARENT_REPORT : reported
  CAMPAIGN ||--o{ LEAD : attributed
  CAMPAIGN ||--o{ CONTENT_ITEM : includes
  CONTENT_ITEM ||--o{ CONTENT_VERSION : versioned
  CONTENT_ITEM ||--o{ CONTENT_REVIEW : reviewed
  PROJECT ||--o{ TASK : tracks
```

> ERD này mô tả **quan hệ khái niệm**. Chưa mô tả tất cả foreign keys, nullability, unique indexes hay các bảng nối nhiều-nhiều.

### 7.3. Key fields và ràng buộc đề xuất

| Entity | Trường tiêu biểu | Ràng buộc lưu ý |
|---|---|---|
| `students` | `id`, `code`, `full_name`, `status`, `level_id`, timestamps | `code` unique; hạn chế PII |
| `guardians` | `id`, `full_name`, `phone`, `email` | Dedupe có kiểm tra; không gộp tự động |
| `student_guardians` | `student_id`, `guardian_id`, `relationship`, `is_primary` | PK composite/unique theo cặp |
| `enrollments` | `id`, `student_id`, `course_id`, `status`, `start_date`, `end_date` | Lịch sử không ghi đè |
| `classes` | `id`, `course_id`, `class_type`, `capacity`, `status` | `GROUP/ONE_TO_ONE`; check capacity |
| `class_schedules` | `class_id`, `weekday`, `start_time`, `timezone`, `duration_min` | Effective dates |
| `class_sessions` | `class_id`, `starts_at`, `ends_at`, `status`, `rescheduled_from_id` | UTC timestamps; duplicate prevention |
| `attendance` | `session_id`, `student_id`, `status`, `recorded_by` | Unique (`session_id`,`student_id`) |
| `teacher_assignments` | `teacher_id`, `session_id`, `assignment_type` | Tránh chồng lịch và nhập trùng |
| `invoices` | `id`, `enrollment_id`, `billing_period`, `currency`, `total_amount`, `status` | Unique kỳ tùy plan, audit thay đổi |
| `payments` | `id`, `amount`, `currency`, `received_at`, `reference`, `status` | Không tự gán toàn bộ cho một invoice |
| `payment_allocations` | `payment_id`, `invoice_id`, `allocated_amount` | Tổng allocations ≤ payment hợp lệ |
| `teacher_payrolls` | `teacher_id`, `period`, `gross_amount`, `status` | Một payroll hợp lệ/kỳ/quy tắc |
| `assessments` | `student_id`, `assessment_date`, `rubric_version`, `review_status` | Bảo toàn phiên bản rubric |
| `parent_reports` | `student_id`, `report_period`, `approved_by`, `sent_at` | Gửi sau phê duyệt |
| `content_versions` | `content_item_id`, `version_no`, `asset_id`, `submitted_by` | Unique version per item |
| `audit_logs` | `actor_id`, `action`, `entity_type`, `entity_id`, `occurred_at` | Append-only, hạn chế xem |

### 7.4. Nguyên tắc thiết kế dữ liệu

1. Sử dụng khóa chính ổn định, foreign keys/indexes và transaction cho thay đổi liên quan nhiều bảng.
2. Timestamp lưu UTC; hiển thị timezone phù hợp từng lớp/người dùng.
3. Dữ liệu tài chính dùng kiểu **DECIMAL**, không dùng floating-point để lưu số tiền.
4. Tiền tệ được lưu rõ (`VND`, `USD`…), có snapshot tỷ giá nếu quy đổi.
5. File video, ảnh, PDF lưu tại storage; database giữ metadata, checksum/reference và quyền truy cập.
6. Soft-delete/archiving cho dữ liệu phù hợp; tránh xóa lịch sử finance/audit.
7. Không để email hoặc số điện thoại làm primary key.
8. Các enum/status cần tài liệu state transitions; backend từ chối chuyển trạng thái trái quy tắc.
9. Dữ liệu học viên và phụ huynh phải có chính sách phân quyền, retention và đồng ý phù hợp.
10. Mỗi nghiệp vụ quan trọng cần `created_by`, `updated_by`, audit events tương ứng.

---

## 8. API design — Endpoint map gợi ý

**Base path (đề xuất):** `/api/v1`. Dùng REST; mọi endpoint có authentication/authorization theo domain và resource-level permission.

| Domain | Endpoints tiêu biểu |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Users/RBAC | `GET/POST /users`, `GET /roles`, `PATCH /users/:id/roles` |
| CRM | `GET/POST /leads`, `PATCH /leads/:id`, `POST /leads/:id/activities` |
| Trial | `GET/POST /trial-bookings`, `POST /trial-bookings/:id/assessment` |
| Enrollment | `POST /leads/:id/convert`, `GET/POST /enrollments` |
| Students | `GET/POST /students`, `GET/PATCH /students/:id`, `GET /students/:id/timeline` |
| Guardians | `GET/POST /guardians`, `POST /students/:id/guardians` |
| Courses/Classes | `GET/POST /courses`, `GET/POST /classes`, `GET /classes/:id` |
| Sessions | `GET /class-sessions`, `POST /classes/:id/sessions`, `PATCH /class-sessions/:id` |
| Attendance | `GET/PUT /class-sessions/:id/attendance` |
| Teachers | `GET/POST /teachers`, `GET /teachers/me/schedule`, `POST /teachers/:id/availability` |
| Academic | `GET/POST /assessments`, `GET/POST /coaching-sessions`, `GET /students/:id/growth-passport` |
| Parent Reports | `POST /parent-reports/drafts`, `POST /parent-reports/:id/approve`, `POST /parent-reports/:id/send` |
| Finance | `GET/POST /invoices`, `POST /invoices/:id/issue`, `GET/POST /payments`, `GET/POST /expenses` |
| Payroll | `POST /payroll-periods/:id/generate`, `POST /teacher-payrolls/:id/approve`, `POST /teacher-payrolls/:id/mark-paid` |
| Marketing | `GET/POST /campaigns`, `GET /analytics/marketing-funnel` |
| Media | `GET/POST /content-items`, `POST /content-items/:id/versions`, `POST /content-items/:id/reviews` |
| Tasks | `GET/POST /projects`, `GET/POST /tasks`, `PATCH /tasks/:id` |
| Automations | `GET /automations`, `GET /automation-runs`, `POST /automations/:id/enable` |
| Dashboards | `GET /dashboards/me`, `GET /analytics/operations` |

### 8.1. API conventions

- Cursor/offset pagination nhất quán cho danh sách.
- Filter, sort, search có whitelist field.
- DTO và validation ở API boundary.
- Chuẩn lỗi đồng nhất: `code`, `message`, `details`, `requestId`.
- Idempotency keys cho hành động tạo invoice/payment có nguy cơ lặp.
- OpenAPI/Swagger cho contracts và role requirements.
- Rate limiting, audit logs cho các endpoint liên quan authentication và tài chính.
- Không cho client gán thẳng trạng thái tài chính được phê duyệt hoặc quyền hệ thống.

---

## 9. UX / Information Architecture

### 9.1. Sitemap dự kiến

```text
Hoper Hub
├── Overview
│   ├── Dashboard
│   ├── My Tasks
│   └── Notifications
├── Admissions
│   ├── Leads
│   ├── Pipeline
│   └── Trial Classes
├── Academic
│   ├── Students & Parents
│   ├── Classes & Schedule
│   ├── Teachers
│   ├── Assessments
│   ├── Personal Coaching
│   ├── Growth Passport
│   └── Parent Reports
├── Finance
│   ├── Invoices & Payments
│   ├── Expenses
│   ├── Teacher Payroll
│   └── Reports
├── Growth
│   ├── Marketing Campaigns
│   ├── Media Studio
│   └── Content Calendar
├── Operations
│   ├── Projects & Tasks
│   ├── SOP Library
│   └── Approvals
├── Analytics
└── Settings
    ├── Users & Roles
    ├── Courses & Pricing
    ├── Integrations
    ├── Automations
    └── Audit Logs
```

### 9.2. UI principles

- **Desktop-first responsive**, hỗ trợ tablet/mobile cho tác vụ nhanh.
- Left sidebar theo role + top bar search/notifications/profile.
- List, Board (Kanban), Calendar cho các đối tượng phù hợp; không ép mọi module dùng cùng một view.
- Các hành động phổ biến trong 1–2 click: điểm danh, add lead, lập lịch học thử, tạo invoice, mở lesson log.
- Detail page theo tab, giữ ngữ cảnh và lịch sử thay đổi.
- Empty states hướng dẫn bước tiếp theo; loading/error states rõ ràng.
- Form autosave phù hợp ở các bản nháp dài, nhưng **không** tự phát hành invoice hoặc gửi report.
- Hiển thị các KPI có ngày kỳ và cách tính; tránh số liệu không có ngữ cảnh.
- Không show thông tin cá nhân của học viên trong notification hoặc preview công khai.

### 9.3. Brand UI tokens [BRAND]

| Token | Giá trị | Dùng cho |
|---|---|---|
| Primary / Royal Blue | `#0666D9` | Primary actions, links, active navigation |
| Deep Navy | `#162A55` | Headings, sidebar/dark sections |
| Purple | `#5828BF` | Growth/academic accent |
| Coral | `#FF6542` | Warmth, action cues (không dùng thay mọi màu báo lỗi) |
| Sky Blue | `#27B8E8` | Light educational accents |
| Light Lavender | `#E9D5FF` | Background/subtle states |
| Heading font | Poppins ExtraBold | Main headings / selected emphasis |
| Body font | Inter Regular | Tables, content, forms |

**Định hướng thương hiệu:** Modern, clean, spacious, youthful but professional; hạn chế phụ thuộc vào hình hoạt họa generic hoặc màu cầu vồng. Tham chiếu visual identity ở trang 15–16 của *Hoper English Brand Strategy*.

---

## 10. Technical architecture

### 10.1. Kiến trúc đề xuất: Modular Monolith

```mermaid
flowchart TB
  UI[Next.js / TypeScript / Tailwind / shadcn/ui]
  API[NestJS REST API]
  AUTH[Auth / RBAC / Policy Guards]
  DB[(MySQL + Prisma)]
  JOBS[Scheduler / Job Queue / Automation Worker]
  FILES[File Storage - Google Drive initially]
  EXT[Email / Notifications / Zoom / Future Integrations]

  UI --> API
  API --> AUTH
  API --> DB
  API --> JOBS
  API --> FILES
  JOBS --> DB
  JOBS --> EXT
```

**Backend module boundaries:** `identity`, `crm`, `students`, `classes`, `teachers`, `academic`, `finance`, `marketing`, `media`, `operations`, `analytics`, `automation`, `shared`.

### 10.2. Recommended stack

| Layer | Công nghệ đề xuất | Ghi chú |
|---|---|---|
| Frontend | Next.js + TypeScript | Role-based pages, forms, dashboards |
| Styling | Tailwind CSS + shadcn/ui | Hệ design tokens nhất quán |
| Backend | NestJS | Domain modules + REST |
| Data | MySQL | Quan hệ chặt, transactions |
| ORM | Prisma | Schema/migrations; kiểm thử tương thích provider |
| Auth | Secure cookie session hoặc JWT được triển khai đúng chuẩn | Chốt chiến lược trước code |
| Validation | class-validator/Zod | Validate input tại boundary |
| Docs | OpenAPI | API contracts |
| Jobs | Scheduler/queue với persistence | Không để job quan trọng chạy chỉ trong memory |
| Storage | Drive ban đầu; object storage khi mở rộng | Store links + metadata |
| Logging | Structured logs + request ID | Redact sensitive data |
| Tests | Unit, integration, E2E | Ưu tiên luồng nghiệp vụ cốt lõi |

### 10.3. Repository layout

```text
hoper-hub/
├── apps/
│   ├── web/
│   └── api/
├── packages/
│   ├── shared-types/
│   └── ui/                    # optional
├── docs/
│   ├── PRODUCT_BLUEPRINT.md
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_SPEC.md
│   ├── RBAC.md
│   ├── SOP.md
│   └── ROADMAP.md
├── infrastructure/
├── AGENTS.md
└── README.md
```

### 10.4. File storage, reliability và cost

- Dùng Google Drive giai đoạn đầu nếu phù hợp quy mô, chỉ lưu đường dẫn/metadata tại DB; không tạo public links chứa dữ liệu học viên.
- Lưu DB trên dịch vụ có backup/restore thực tế; phải thử phục hồi dữ liệu định kỳ.
- Free hosting là lựa chọn **prototype/test**, không được mặc định có SLA hay khả năng chạy jobs liên tục.
- Backend cần chạy ổn định nếu có nhắc lịch, hóa đơn, báo cáo, payroll định kỳ.
- Có cơ chế job lock, idempotency và giám sát; không phụ thuộc cron trên máy cá nhân.
- Chi phí cần tính cả hosting, DB, storage, email/SMS, domain, backups, monitoring và thời gian bảo trì.

---

## 11. Security, privacy, audit và data governance

Hoper phục vụ học viên nhỏ tuổi, vì vậy **privacy-by-design** là yêu cầu cốt lõi, không phải tính năng thêm sau.

### 11.1. Security baseline

- HTTPS; cookie HttpOnly/Secure/SameSite nếu dùng session cookies.
- Hash password với thuật toán phù hợp; không lưu plain text.
- Backend RBAC và object-level authorization.
- Rate limit login, API nhạy cảm; chống brute-force.
- Validation/sanitization input; phòng CSRF/XSS/SQL injection bằng thiết kế phù hợp.
- Secrets trong secret manager/env vars, không commit vào git.
- Hạn chế tải xuống hàng loạt danh sách liên hệ.
- Audit log: login, role changes, invoice adjustments, refunds, payroll approval, data export, access to sensitive records when appropriate.
- Sao lưu DB có mã hóa và kiểm thử restore; phân tách quyền backup.
- Observability: logs, errors, job failures, health checks.

### 11.2. Privacy & student safeguarding

- Chỉ thu thập thông tin học viên cần thiết cho mục đích học tập/vận hành.
- Lưu thông tin guardian và bằng chứng đồng ý phù hợp trước khi gửi thông báo hoặc sử dụng hình ảnh học viên.
- Teacher chỉ thấy học viên trong lớp được phân công.
- Media chỉ dùng hình ảnh/clip học viên khi có quyền sử dụng hợp lệ và được duyệt.
- Parent report gửi đến guardian đã được xác nhận, không gửi link công khai.
- Quy định thời gian lưu trữ, quy trình xóa/ẩn danh, yêu cầu sửa thông tin và xử lý sự cố dữ liệu.
- Trước khi xử lý dữ liệu cá nhân trẻ em ở quy mô thực tế, cần rà soát yêu cầu pháp luật hiện hành với người có chuyên môn phù hợp.

---

## 12. Roadmap theo giai đoạn

> **Ước lượng để lập kế hoạch**, không phải cam kết thời gian. Phụ thuộc số người làm, mức hoàn chỉnh codebase, chi tiết business rules, test và dữ liệu thật.

### Phase 0 — Discovery & Foundation Design (1–2 tuần dự kiến)

**Deliverables:** PRD xác nhận, workflows, permission matrix, ERD chi tiết, UI navigation, conventions, backlog P0.

**Exit gate:** Rio và Sandy thống nhất chính sách học phí, phân quyền, luồng học thử, lịch lớp, bảo mật dữ liệu.

### Phase 1 — Operational MVP (6–8 tuần dự kiến)

**Build:** Auth/RBAC, CRM, Students/Guardians, Classes/Sessions/Attendance, basic Teacher Workspace, Invoices/Payments/Expenses, notifications/audit, overview dashboard.

**Exit gate:** Có thể vận hành một quy trình hoàn chỉnh `lead → trial → enroll → class → invoice/payment` và xuất được dữ liệu cơ bản.

### Phase 2 — Academic & Collaboration (4–6 tuần dự kiến)

**Build:** Assessments, Personal Coaching, Growth Passport, Parent Reports, Teacher Payroll, Projects/Tasks, Media Studio.

**Exit gate:** Có thể tạo report đã duyệt, ghi nhận coaching, tổng hợp payroll nháp và duyệt nội dung media.

### Phase 3 — Automation & Intelligence (4–6 tuần dự kiến)

**Build:** Renewal/tuition reminders, report drafts, payroll batch, source attribution, marketing analytics, executive dashboards, automation monitoring.

**Exit gate:** Các jobs định kỳ chạy có log/retry; số liệu có định nghĩa và đối soát được.

### Phase 4 — Expanded Learning Platform (chưa định thời hạn)

**Build tùy nhu cầu:** Student/Parent Portal, Hoper Challenge Club, achievements, material library, self-service scheduling, payment integrations, AI drafting hỗ trợ con người.

**Exit gate:** Chỉ mở rộng sau khi P0/P1 hoạt động ổn định và có người chịu trách nhiệm vận hành.

---

## 13. MVP backlog đề xuất (ưu tiên triển khai)

| Sprint / nhóm | Work items | Dependency | Hoàn thành khi |
|---|---|---|---|
| Foundation | Repo, env config, design tokens, auth, RBAC, audit base | — | User login, role guards, test access |
| CRM | Leads, activities, pipeline, owner/follow-up, trial | Foundation | Chạy được lead → trial |
| Students | Student/Guardian profiles, links, enrollment | CRM | Không tạo duplicate student từ lead |
| Classes | Course/class/schedule/session/attendance | Students, Teachers base | Xem lịch và điểm danh từng session |
| Teachers | Profiles, assignment, teacher dashboard | Classes base | Teacher chỉ thấy lớp mình |
| Finance | Tuition plans, invoices, payments, balances, expenses | Enrollment | Partial payment và balance đúng |
| Overview | Dashboard cards theo quyền | Core entities | KPI cơ bản đúng với dữ liệu mẫu |
| Quality | E2E, backup restore, audit, access review | Tất cả P0 | UAT pass và có rollback plan |

### 13.1. Tiêu chí nghiệm thu tổng thể

- [ ] Founder/Admin tạo user và cấp role hợp lệ; người khác không tự nâng quyền.
- [ ] Lead được nhập từ website/nhập tay, phân công và có activity timeline.
- [ ] Có thể đặt trial và ghi nhận kết quả.
- [ ] Chuyển lead thành student/guardian/enrollment không mất lịch sử.
- [ ] Một guardian có thể liên kết nhiều students khi có quyền.
- [ ] Có thể tạo lớp 1:1/nhóm, lịch lặp, session, đổi lịch, học bù.
- [ ] Teacher chỉ xem và sửa dữ liệu buổi học được giao.
- [ ] Attendance giữ lịch sử chỉnh sửa và tránh duplicate per session/student.
- [ ] Invoice có kỳ thu, dòng tiền, trạng thái, thông tin công nợ.
- [ ] Partial payments tính số dư chính xác.
- [ ] Không được phê duyệt/hủy/hoàn tiền nếu không có quyền.
- [ ] Audit log lưu các thay đổi nhạy cảm.
- [ ] Dashboard không cộng trùng số học viên.
- [ ] Job nhắc việc không gửi hai lần khi retry.
- [ ] Dữ liệu riêng tư không bị tiết lộ qua trang hoặc API ngoài phạm vi.
- [ ] Backup/restore tối thiểu một lần trên môi trường thử nghiệm.
- [ ] UI khả dụng trên desktop và mobile cho tác vụ thiết yếu.

### 13.2. Test scenarios bắt buộc

1. **Authorization:** Teacher truy cập invoice của học viên → bị từ chối; Teacher xem class không được giao → bị từ chối.
2. **Duplicate conversion:** Bấm convert lead hai lần → không tạo hai student/enrollment.
3. **Schedule conflict:** Một giáo viên bị phân trùng lịch → có cảnh báo/kiểm soát theo rule.
4. **Rescheduling:** Đổi một session không làm thay đổi tất cả các buổi cùng thứ.
5. **Payment allocation:** Invoice 1.000.000 VND nhận 400.000 rồi 600.000 → balance 0, trạng thái đúng.
6. **Invoice generation:** Chạy scheduler hai lần cùng kỳ → không tạo trùng invoice.
7. **Parent report approval:** Draft chưa duyệt → không gửi được.
8. **Media approval:** Content chưa approved → không chuyển Published nếu policy cấm.
9. **Data export:** Chỉ role có quyền mới export hồ sơ liên hệ.
10. **Backup restoration:** Khôi phục và kiểm tra dữ liệu mẫu còn nguyên vẹn.

---

## 14. Các quyết định sản phẩm còn mở

Những mục sau **phải có người phụ trách và biên bản chốt**, trước khi xây sâu vào business rules.

| ID | Câu hỏi | Người đề xuất chịu trách nhiệm | Rủi ro nếu chưa chốt |
|---|---|---|---|
| DEC-01 | Quy trình từ trial → enrollment và điểm xác nhận chính thức? | Rio + Sandy | Trùng hồ sơ, invoice sai |
| DEC-02 | Quy định học phí/tháng, ngày đến hạn, học giữa tháng? | Rio + Finance | Công nợ sai |
| DEC-03 | Bảo lưu, đổi lớp, học bù, học hoàn tiền? | Rio + Sandy | Lịch/lương/học phí sai |
| DEC-04 | Quy tắc trả lương giáo viên theo giờ, buổi, hủy/học bù? | Sandy + Rio | Tranh chấp thù lao |
| DEC-05 | Ai phê duyệt giảm giá/hoàn tiền/chi phí/phát hành nội dung? | Founders | Sai quyền, mất kiểm soát |
| DEC-06 | Dữ liệu nào giáo viên và media được phép xem? | Sandy + Rio | Lộ dữ liệu học viên |
| DEC-07 | Bằng chứng đồng ý của phụ huynh và chính sách bảo mật? | Rio + tư vấn chuyên môn | Rủi ro pháp lý/dữ liệu |
| DEC-08 | Mẫu monthly assessment và Growth Passport cụ thể? | Sandy | Báo cáo không nhất quán |
| DEC-09 | Quy tắc báo cáo doanh thu, chi phí, lợi nhuận? | Rio + Finance | KPI tài chính gây hiểu nhầm |
| DEC-10 | Nhà cung cấp hosting/DB/email và độ tin cậy cần đạt? | Technical owner | Automation gián đoạn |

---

## 15. Hướng dẫn giao việc cho Codex

**Không yêu cầu Codex xây toàn bộ blueprint trong một prompt.** Trước tiên cần xác nhận PRD và tạo các milestones nhỏ, có nghiệm thu riêng.

### Prompt khởi đầu đề xuất

```text
You are implementing Hoper Hub, a modular internal operations platform
for Hoper English. Read docs/PRODUCT_BLUEPRINT.md and existing AGENTS.md.

Stack: Next.js + TypeScript frontend; NestJS backend; MySQL + Prisma;
Tailwind/shadcn UI; REST API.

First task:
1. Inspect the repository and report current implementation status.
2. Identify gaps against Phase 1 P0 only.
3. Propose a minimal ordered implementation plan and file changes.
4. Do not change unrelated modules or invent unconfirmed business rules.
5. Implement only the first agreed scoped slice.
6. Enforce RBAC at API and record level; add tests for each slice.
7. At completion: summarize changed files, tests, risks, next action.

Business defaults:
- 3 structured sessions per week, 60 minutes each (configurable per course).
- Monthly tuition and monthly teacher pay cycle (rules require confirmation).
- Student records are distinct from login user accounts.
- A class has many class sessions.
- No sensitive student data exposed to media roles.
- Financial transactions require auditability and approved status flows.
```

### Tài liệu nên tách từ blueprint khi bắt đầu implementation

- `docs/PRD.md` — user stories, use cases, functional requirements.
- `docs/RBAC.md` — permission-by-action và data scopes.
- `docs/DATABASE_SCHEMA.md` — Prisma schema, indexes, constraints.
- `docs/API_SPEC.md` — OpenAPI contract.
- `docs/AUTOMATIONS.md` — triggers, conditions, idempotency, retry.
- `docs/DESIGN_SYSTEM.md` — layout, tokens, reusable UI patterns.
- `docs/SOP.md` — quy trình vận hành thực tế.
- `docs/ROADMAP.md` — backlog, sprint goals, acceptance criteria.

---

## 16. Khuyến nghị triển khai cuối cùng

1. **Xây luồng cốt lõi trước:** CRM → Student/Guardian → Enrollment → Class/Session → Invoice/Payment.
2. **Chuẩn hóa dữ liệu trước automation:** dữ liệu không đáng tin cậy thì tự động hóa chỉ nhân rộng lỗi.
3. **Gắn Academic vào quy trình vận hành:** Coaching, Growth Passport, assessment và parent reports là điểm khác biệt giáo dục của Hoper, không phải tính năng phụ.
4. **Dùng Media & Marketing để đo giá trị thực:** nội dung phải kết nối được với chiến dịch, lead và học viên mới khi dữ liệu cho phép.
5. **Không triển khai quyết định kinh doanh chưa được thống nhất vào code:** đặc biệt học phí, trả lương, hoàn tiền, doanh thu/lợi nhuận và quyền duyệt.
6. **Bảo vệ học viên nhỏ tuổi:** dữ liệu, hình ảnh, quyền phụ huynh và phạm vi truy cập phải là điều kiện nghiệm thu.
7. **Triển khai theo vertical slices:** mỗi đợt phải đưa được một quy trình sử dụng thực tế vào hoạt động, thay vì tạo nhiều màn hình chưa kết nối.

> **North Star:** Hoper Hub không chỉ giúp Hoper biết mình có bao nhiêu học viên và bao nhiêu doanh thu; hệ thống cần giúp đội ngũ hiểu **từng học viên đang tiến bộ ra sao**, **giáo viên cần hỗ trợ gì**, **phụ huynh được thông tin như thế nào** và **tổ chức đang hoạt động hiệu quả đến đâu**.

---

## 17. Tài liệu nguồn và phạm vi tham chiếu

### Nguồn nội bộ

- **Hoper English Brand Strategy** (23 trang, bản người dùng cung cấp). Nội dung trực tiếp được tham chiếu gồm:
  - Brand foundation, positioning, brand promise: trang 1–4.
  - HOPER Growth Method: trang 4–5.
  - Student Journey (Discover, Build, Express, Thrive): trang 5–6.
  - Signature Experience (3 × 60′, monthly coaching, Challenge Club): trang 6–7.
  - Growth Passport & recognition: trang 10–11.
  - Lesson Structure & Progress Monitoring: trang 11–13.
  - Teacher Standards: trang 14–15.
  - Visual Identity & Brand Voice: trang 15–17.
  - Brand Implementation Roadmap: trang 20–22.

### Nội dung thiết kế đề xuất

Các phần về **phân quyền chi tiết, table schema, API endpoints, automation matrix, analytics formulas, UX navigation, architecture, roadmap và test cases** là **đề xuất phát triển Hoper Hub trong tài liệu này**, không phải nội dung Hoper Brand Strategy đã xác nhận. Cần tiến hành xác nhận nghiệp vụ, kỹ thuật và quyền truy cập trước khi đưa vào sản xuất.

---

**Hoper English — Learn with Hope. Grow with Confidence.**  
**Hoper Hub — Operational clarity. Meaningful learning. Sustainable growth.**
