'use client';

export default function ErrorPage({ reset }) {
  return <main id="main" className="auth-box">
    <h1>Không tải được trang</h1>
    <p>Kiểm tra kết nối với Hoper Hub rồi thử lại.</p>
    <button type="button" className="button" onClick={reset}>Thử lại</button>
  </main>;
}
