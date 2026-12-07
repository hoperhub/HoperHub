export const errorMessages: Record<string, string> = {
  TASK_ASSIGNEE_UNAVAILABLE: 'Người phụ trách đã chọn không còn khả dụng cho công việc này.',
  INVALID_STATE: 'Trạng thái hiện tại không cho phép thao tác này.',
  SCHEDULE_CONFLICT: 'Giáo viên đã có lịch trùng. Hãy chọn khung giờ khác.',
  VERSION_CONFLICT: 'Lịch đã thay đổi. Tải dữ liệu mới trước khi thử lại.',
  INVALID_TRIAL_SLOT: 'Chọn giờ bắt đầu trong tương lai và giờ kết thúc sau giờ bắt đầu.',
  INVALID_CONTACT_CHANNEL: 'Nhập email hoặc số điện thoại hợp lệ.',
  CONVERSION_PENDING_DEPENDENCIES: 'Chờ hồ sơ học viên/người giám hộ và ghi danh (B4/B5).',
  PEOPLE_ALREADY_LINKED: 'Hồ sơ này đã được liên kết. Hãy tải lại để xem trạng thái.',
  STUDENT_NAME_REQUIRED: 'Nhập tên học viên mới hoặc chọn hồ sơ có sẵn.',
  CHOOSE_LINK_OR_CREATE: 'Chọn hồ sơ có sẵn hoặc nhập tên mới, không dùng cả hai.',
  LINK_EXISTS: 'Hai hồ sơ đã có liên kết đang hoạt động.',
  PROFILE_ARCHIVED: 'Hồ sơ đã được lưu trữ.',
  ACTIVE_GUARDIAN_LINKS: 'Kết thúc các liên kết đang hoạt động trước khi lưu trữ.',
  TEACHER_HAS_TRIALS: 'Xử lý lịch học thử đang đặt trước khi lưu trữ hoặc đổi tài khoản.',
  TEACHER_ACCOUNT_ALREADY_LINKED: 'Tài khoản đã được liên kết với hồ sơ khác.',
  AVAILABILITY_OVERLAP: 'Các khung giờ trong lịch rảnh bị chồng nhau.',
  INVALID_AVAILABILITY: 'Kiểm tra ngày hiệu lực và giờ bắt đầu/kết thúc.',
  INVALID_EFFECTIVE_DATE: 'Ngày hiệu lực không được ở quá khứ.',
  INVALID_TIMEZONE: 'Nhập múi giờ IANA hợp lệ, ví dụ Asia/Ho_Chi_Minh.',
  CAPACITY_CONFLICT: 'Lớp không đủ chỗ trong khoảng hiệu lực.',
  STALE_VERSION: 'Dữ liệu đã đổi. Tải lại trước khi lưu.',
  SESSION_LOCKED: 'Buổi này không thể chỉnh sửa bằng thao tác đã chọn.',
  TEACHER_OUTSIDE_AVAILABILITY: 'Khung giờ nằm ngoài lịch rảnh của giáo viên.',
  TEACHER_HAS_SESSIONS: 'Xử lý các buổi đã đặt trước khi thay đổi hồ sơ.',
  TEACHER_NOT_ASSIGNED: 'Chưa có giáo viên được phân công cho ngày này.',
  HISTORICAL_ROSTER_LOCKED: 'Không đổi danh sách của buổi đã bắt đầu.',
  PROGRAM_MISMATCH: 'Lớp không cùng chương trình.',
  ENROLLMENT_EXISTS: 'Học viên đã có ghi danh đang hiệu lực cho chương trình.',
  HTTP_401: 'Phiên đã hết hạn. Vui lòng đăng nhập lại.',
  HTTP_403: 'Bạn không có quyền thực hiện thao tác này.',
  HTTP_404: 'Không tìm thấy bản ghi trong phạm vi của bạn.',
  HTTP_400: 'Kiểm tra thông tin đã nhập.',
  SERVICE_UNAVAILABLE: 'Dịch vụ tạm thời chưa sẵn sàng.',
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

export async function json<T>(path: string, options?: RequestInit, version: 'v1' | 'v2' = 'v1'): Promise<T> {
  const response = await fetch('/api/' + version + '/' + path, { cache: 'no-store', ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { code?: string; fields?: Record<string, string>; requestId?: string };
    const code = body.code ?? 'HTTP_' + response.status;
    if (response.status === 401) window.location.replace('/login');
    const retry = response.headers.get('Retry-After');
    const message = response.status === 429 ? 'Quá nhiều yêu cầu. ' + (retry && /^\d+$/.test(retry)
      ? 'Thử lại sau ' + retry + ' giây.' : 'Vui lòng thử lại sau.')
      : errorMessages[code] ?? errorMessages['HTTP_' + response.status] ?? 'Không thể thực hiện yêu cầu (' + code + ').';
    throw new ApiError(message + (response.status >= 500 && body.requestId ? ' Mã yêu cầu: ' + body.requestId : ''),
      response.status, code, body.fields);
  }
  return response.json() as Promise<T>;
}

