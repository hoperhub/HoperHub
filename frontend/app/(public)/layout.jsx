import Link from 'next/link';

export default function PublicLayout({ children }) {
  return <div className="public-shell">
    <header className="public-header"><div className="public-width">
      <Link className="brand" href="/"><span className="mark" aria-hidden="true">H</span>Hoper English</Link>
      <nav aria-label="Điều hướng website">
        <Link href="/chuong-trinh">Chương trình</Link>
        <Link href="/dang-ky-hoc-thu">Học thử</Link>
        <Link href="/login">Vào Hub</Link>
      </nav>
    </div></header>
    <main id="main">{children}</main>
    <footer className="public-footer"><div className="public-width">Hoper English</div></footer>
  </div>;
}
