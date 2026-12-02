const icons = {
  logo: '<path fill="currentColor" stroke="none" d="M5 5a2 2 0 0 1 4 0v5h6V5a2 2 0 0 1 4 0v14a2 2 0 0 1-4 0v-5H9v5a2 2 0 0 1-4 0z"/>',
  home: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  crm: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18-13v6m-3-3h6"/><circle cx="9" cy="7" r="4"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
  teacher: '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5m-4 0h8m-8-9 3-3 2 2 3-3"/>',
  book: '<path d="M12 6a6 6 0 0 0-4-1.5H3v14h6a4 4 0 0 1 3 1.5 4 4 0 0 1 3-1.5h6v-14h-5A6 6 0 0 0 12 6v14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2"/>',
  academic: '<path d="m2 10 10-5 10 5-10 5-10-5Zm4 2v5c3 3 9 3 12 0v-5m4-2v6"/>',
  wallet: '<path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V8H5a2 2 0 0 1-2-2m18 6h-5a2 2 0 0 0 0 4h5"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
  marketing: '<path d="M3 11v4a2 2 0 0 0 2 2h3l3 4h2l-2-4h2l7 3V6l-7 3H5a2 2 0 0 0-2 2Zm10-2v8m7-6 2-1m-2 5 2 1"/>',
  media: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-4 4 3 4-5 5 5"/>',
  chart: '<path d="M3 3v18h18M8 16v-4m5 4V8m5 8V5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.5 2.5-2 .9-2.2-1.2-2 3.5 1.9 1.6v2.4l-1.9 1.6 2 3.5 2.2-1.2 2 .9.5 2.5h4l.5-2.5 2-.9 2.2 1.2 2-3.5-1.9-1.6v-2.4l1.9-1.6-2-3.5-2.2 1.2-2-.9L14 3z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  note: '<path d="M6 3h12a2 2 0 0 1 2 2v12l-4 4H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm10 18v-5h4M8 8h8m-8 4h6"/>',
  message: '<path d="M20 15a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2zM8 8h8m-8 4h5"/>',
  trend: '<path d="m3 16 6-6 4 4 7-8m-5 0h5v5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 8v8m6-8v5"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18m-18 5h18M10 4v16"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'
};

const modules = {
  overview: { title: 'Tổng quan', icon: 'home', items: ['Tổng quan', 'Hoạt động gần đây', 'Hiệu suất vận hành'] },
  crm: { title: 'Tuyển sinh', icon: 'crm', items: ['Tất cả liên hệ', 'Mới', 'Đã tư vấn', 'Đã đặt lịch học thử', 'Đã ghi danh'], views: ['list', 'table', 'board'] },
  students: { title: 'Học viên', icon: 'users', items: ['Tất cả học viên', 'Đang học', 'Học thử', 'Phụ huynh', 'Tiến độ học tập'], views: ['list', 'table'] },
  teachers: { title: 'Giáo viên', icon: 'teacher', items: ['Tất cả giáo viên', 'Đang giảng dạy', 'Lịch rảnh'], views: ['list', 'table'] },
  classes: { title: 'Lớp học', icon: 'book', items: ['Tất cả lớp học', 'Đang học', 'Sắp mở', 'Điểm danh'], views: ['list', 'table'] },
  calendar: { title: 'Lịch', icon: 'calendar', items: ['Tất cả lịch', 'Lịch giảng dạy', 'Học thử', 'Coaching', 'Workshop'] },
  academic: { title: 'Học thuật', icon: 'academic', items: ['Chương trình học', 'Growth Passport', 'Coaching', 'Workshop', 'Phản hồi học viên'], views: ['list', 'table'] },
  finance: { title: 'Tài chính', icon: 'wallet', items: ['Tất cả hóa đơn', 'Chờ thanh toán', 'Đã thanh toán'], views: ['table', 'list'] },
  tasks: { title: 'Công việc', icon: 'tasks', items: ['Tất cả công việc', 'Cần xử lý', 'Đã hoàn tất'], views: ['list', 'board'] },
  marketing: { title: 'Marketing', icon: 'marketing', items: ['Chiến dịch', 'Kênh tuyển sinh', 'Lịch nội dung'], views: ['list', 'board'] },
  media: { title: 'Nội dung', icon: 'media', items: ['Tất cả nội dung', 'Bản nháp', 'Chờ duyệt', 'Đã đăng'], views: ['list', 'board'] },
  reports: { title: 'Báo cáo', icon: 'chart', items: ['Vận hành', 'Học thuật', 'Tài chính'], views: ['list', 'table'] },
  settings: { title: 'Cài đặt', icon: 'settings', items: ['Tài khoản', 'Giao diện', 'Quản trị tài khoản'] }
};

const roles = {
  ceo: { name: 'Rio', initials: 'R', title: 'CEO', email: 'rio@hoper.example' },
  academic: { name: 'Sandy', initials: 'S', title: 'Academic Director', email: 'sandy@hoper.example' },
  teacher: { name: 'Ngọc Mai', initials: 'NM', title: 'Giáo viên', email: 'mai@hoper.example' },
  student: { name: 'Minh Anh', initials: 'MA', title: 'Học sinh', email: 'minhanh@hoper.example' },
  parent: { name: 'Thu Hà', initials: 'TH', title: 'Phụ huynh', email: 'thuha@hoper.example' },
  admin: { name: 'Admin', initials: 'AD', title: 'Admin', email: 'admin@hoper.example' }
};

function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function parseDate(value) {
  return new Date(value + 'T12:00:00');
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

const todayParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit'
}).formatToParts(new Date());
const today = ['year', 'month', 'day'].map((key) => todayParts.find((part) => part.type === key).value).join('-');
const roster = ['Nguyễn Minh Anh', 'Trần Gia Bảo', 'Lê Khánh Linh', 'Phạm Hoàng Nam', 'Vũ An Nhiên', 'Đỗ Tuệ Minh'];
const schedule = [
  { id: 's1', title: 'Discover A1 · A1-01', type: 'Lớp học', subtitle: 'Từ vựng và phản xạ giao tiếp', date: today, time: '17:00', end: '18:00', teacher: 'Ngọc Mai', room: 'Phòng 01', count: 6, status: 'Chưa điểm danh' },
  { id: 's2', title: 'Build A2 · A2-02', type: 'Lớp học', subtitle: 'Thực hành hội thoại theo cặp', date: today, time: '18:15', end: '19:15', teacher: 'Minh Phương', room: 'Phòng 02', count: 5, status: 'Sắp diễn ra' },
  { id: 's3', title: 'Học thử · Minh Khôi', type: 'Học thử', subtitle: 'Đánh giá đầu vào', date: today, time: '19:30', end: '20:30', teacher: 'Sandy', room: 'Phòng 01', count: 1, status: 'Đã xác nhận' },
  { id: 's4', title: 'Express B1 · B1-01', type: 'Lớp học', subtitle: 'Nói theo chủ đề', date: dateKey(addDays(parseDate(today), 1)), time: '17:30', end: '18:30', teacher: 'Ngọc Mai', room: 'Phòng 01', count: 6, status: 'Sắp diễn ra' },
  { id: 's5', title: 'Personal Coaching · A1-01', type: 'Coaching', subtitle: 'Mục tiêu luyện tập tháng này', date: dateKey(addDays(parseDate(today), 2)), time: '18:00', end: '19:00', teacher: 'Sandy', room: 'Trực tuyến', count: 1, status: 'Đã xác nhận' },
  { id: 's6', title: 'Workshop · Speak with Confidence', type: 'Workshop', subtitle: 'Thực hành nói trước nhóm', date: dateKey(addDays(parseDate(today), 4)), time: '16:00', end: '17:30', teacher: 'Sandy', room: 'Phòng 02', count: 12, status: 'Sắp diễn ra' }
];

const records = {
  crm: [
    { title: 'Nguyễn Minh Khôi', type: 'Đã đặt lịch học thử', subtitle: 'Facebook · Sandy', note: 'Liên hệ lại sau buổi học thử để trao đổi kết quả.' },
    { title: 'Hoàng Phương Nhi', type: 'Mới', subtitle: 'Giới thiệu · Rio', note: 'Gia đình quan tâm lớp giao tiếp cho học sinh THCS.' },
    { title: 'Đặng Bảo Ngọc', type: 'Đã tư vấn', subtitle: 'Website · Rio', note: 'Gia đình đang chọn khung giờ phù hợp.' },
    { title: 'Nguyễn Minh Anh', type: 'Đã ghi danh', subtitle: 'Facebook · Rio', note: 'Đã ghi danh lớp Discover A1.' }
  ],
  students: [
    ...roster.map((title, index) => ({ title, type: 'Đang học', subtitle: 'Discover A1 · A1-01', note: index === 0 ? 'Mục tiêu hiện tại: đặt và trả lời câu hỏi giới thiệu bản thân.' : 'Chương trình Discover. Theo dõi tiến độ trong Growth Passport.' })),
    { title: 'Nguyễn Minh Khôi', type: 'Học thử', subtitle: 'Đánh giá đầu vào', session: 's3' }
  ],
  guardians: [
    { id: 'guardian-1', title: 'Thu Hà', type: 'Phụ huynh', subtitle: 'Nguyễn Minh Anh · Discover A1', note: 'Email minh họa: thuha@hoper.example' }
  ],
  teachers: ['Ngọc Mai', 'Minh Phương', 'Sandy'].map((title, index) => ({ title, type: 'Đang giảng dạy', subtitle: ['Discover A1 · Express B1', 'Build A2', 'Học thử · Coaching'][index], note: 'Thông tin phân công lớp và lịch dạy.' })),
  availability: [
    { id: 'availability-1', title: 'Ngọc Mai', type: 'Lịch rảnh', subtitle: 'Thứ Hai và Thứ Tư · 16:00–19:00' },
    { id: 'availability-2', title: 'Minh Phương', type: 'Lịch rảnh', subtitle: 'Thứ Ba và Thứ Năm · 17:00–20:00' }
  ],
  classes: [
    { title: 'Discover A1 · A1-01', type: 'Đang học', subtitle: 'Ngọc Mai · 6 học viên', session: 's1', note: 'Lớp học dành cho học viên bắt đầu giao tiếp.' },
    { title: 'Build A2 · A2-02', type: 'Đang học', subtitle: 'Minh Phương · 5 học viên', session: 's2', note: 'Luyện phản xạ giao tiếp trong tình huống quen thuộc.' },
    { title: 'Express B1 · B1-01', type: 'Sắp mở', subtitle: 'Ngọc Mai · 6 học viên', session: 's4', note: 'Luyện trình bày ý kiến và giao tiếp nhóm.' }
  ],
  academic: [
    { title: 'Discover A1', type: 'Chương trình học', subtitle: 'Discover · Nền tảng giao tiếp', note: 'Thực hành giới thiệu bản thân và đặt câu hỏi ngắn.' },
    { title: 'Nguyễn Minh Anh', type: 'Growth Passport', subtitle: 'Discover · Đã công bố', note: 'Minh Anh đã tự giới thiệu bằng ba câu. Bước tiếp theo là đặt một câu hỏi cho bạn cùng lớp.' },
    { title: 'Personal Coaching · A1-01', type: 'Coaching', subtitle: 'Sandy · Trực tuyến', session: 's5' },
    { title: 'Speak with Confidence', type: 'Workshop', subtitle: 'Sandy · Phòng 02', session: 's6' }
  ],
  finance: [
    { title: 'HP-001 · Nguyễn Minh Anh', type: 'Đã thanh toán', subtitle: 'Discover A1', amount: 1200000, note: 'Học phí kỳ hiện tại.' },
    { title: 'HP-002 · Trần Gia Bảo', type: 'Chờ thanh toán', subtitle: 'Discover A1', amount: 1200000, note: 'Học phí kỳ hiện tại.' },
    { title: 'HP-003 · Lê Khánh Linh', type: 'Chờ thanh toán', subtitle: 'Discover A1', amount: 1200000, note: 'Học phí kỳ hiện tại.' }
  ],
  tasks: [
    { title: 'Điểm danh lớp Discover A1', type: 'Cần xử lý', subtitle: 'Ngọc Mai · Hôm nay', session: 's1' },
    { title: 'Xem lại ghi chú tiến độ A1-01', type: 'Cần xử lý', subtitle: 'Sandy · Hôm nay' },
    { title: 'Đối chiếu học phí kỳ hiện tại', type: 'Cần xử lý', subtitle: 'Rio · Tuần này' },
    { title: 'Xác nhận lịch học thử Minh Khôi', type: 'Đã hoàn tất', subtitle: 'Rio · Hôm nay', session: 's3' }
  ],
  marketing: [
    { title: 'Speak with Confidence', type: 'Chiến dịch', subtitle: 'Rio · Facebook', note: 'Chiến dịch giới thiệu workshop tháng này.' },
    { title: 'Facebook', type: 'Kênh tuyển sinh', subtitle: 'Liên hệ và học thử' },
    { title: 'Giới thiệu hành trình Discover', type: 'Lịch nội dung', subtitle: 'Rio · Facebook' }
  ],
  media: [
    { title: 'Giới thiệu hành trình Discover', type: 'Bản nháp', subtitle: 'Bài viết · Rio' },
    { title: 'Workshop Speak with Confidence', type: 'Chờ duyệt', subtitle: 'Bài viết · Sandy' },
    { title: 'Khoảnh khắc lớp Build A2', type: 'Đã đăng', subtitle: 'Ảnh lớp học · Rio' }
  ],
  reports: [
    { title: 'Tình trạng buổi học', type: 'Vận hành', subtitle: 'Buổi đã ghi nhận và buổi cần xử lý' },
    { title: 'Tiến độ học viên', type: 'Học thuật', subtitle: 'Nhận xét buổi học và Growth Passport' },
    { title: 'Học phí', type: 'Tài chính', subtitle: 'Hóa đơn và tình trạng thanh toán' }
  ]
};

Object.entries(records).forEach(([key, rows]) => rows.forEach((row, index) => { row.id = key + '-' + index; }));
