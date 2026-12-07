export type Locale = 'vi' | 'en';

export interface Catalog {
  programs: { id: string; code: string; slug: string; label: string }[];
  demo: boolean;
  accepting_trials: boolean;
  consent_version: string | null;
}

export const sections = {
  about: {
    vi: ['Về Hoper', 'Hoper English là trung tâm tiếng Anh trực tuyến. Bạn có thể xem chương trình hoặc gửi yêu cầu học thử để trao đổi về mục tiêu học tập.'],
    en: ['About Hoper', 'Hoper English is an online English center. Explore the programs or request a trial to discuss your learning goals.'],
  },
  'hoper-method': {
    vi: ['Phương pháp HOPER', 'Đề cương phương pháp chưa được công bố. Bạn có thể hỏi về nội dung học và cách nhận phản hồi khi trao đổi về buổi học thử.'],
    en: ['HOPER Method', 'The method outline has not been published. When discussing a trial, you can ask what you will study and how you will receive feedback.'],
  },
  'learning-experience': {
    vi: ['Trải nghiệm học tập', 'Trước buổi học thử, hãy xác nhận thời gian và hỏi xem bạn cần chuẩn bị gì để học trực tuyến. Sau buổi học, bạn có thể trao đổi về bước tiếp theo.'],
    en: ['Learning experience', 'Before a trial, confirm the time and ask what you need to join online. After the session, you can discuss next steps.'],
  },
  teachers: {
    vi: ['Giáo viên', 'Chưa có hồ sơ giáo viên công khai. Bạn có thể hỏi về giáo viên phụ trách khi trao đổi về buổi học thử.'],
    en: ['Teachers', 'No teacher profiles are currently published. You can ask who will lead the session when discussing a trial.'],
  },
  contact: {
    vi: ['Liên hệ', 'Thông tin liên hệ trực tiếp chưa được công bố. Khi đăng ký học thử mở, bạn có thể để lại một kênh liên hệ qua biểu mẫu.'],
    en: ['Contact', 'Direct contact details are not published. When trial registration is open, use the form to leave one way to reach you.'],
  },
} as const;
