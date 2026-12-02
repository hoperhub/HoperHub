import Link from 'next/link';
import { publicConfig } from '../../server-api.js';
import { ProgramCards } from './programs.jsx';

export default async function HomePage() {
  const { programs } = await publicConfig();
  return <>
    <section className="hero"><div className="public-width hero-grid">
      <div><h1>Học tiếng Anh.<br/>Tự tin cất tiếng.</h1>
        <p>Hoper English giúp học viên xây nền tảng và luyện sử dụng tiếng Anh qua những tình huống gần gũi.</p>
        <div className="actions"><Link className="button" href="/dang-ky-hoc-thu">Đăng ký học thử</Link>
          <Link href="/chuong-trinh">Xem chương trình</Link></div>
      </div>
      <div className="hero-message"><span>Hoper English</span><p>Learn with hope.<br/>Grow with confidence.</p></div>
    </div></section>
    <section className="public-width public-section"><h2>Chương trình tiếng Anh</h2><ProgramCards programs={programs}/></section>
  </>;
}
