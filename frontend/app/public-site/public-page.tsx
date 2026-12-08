import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sections, type Catalog, type Locale } from './copy';
import { TrialForm } from './trial-form';
import './public.css';

interface PublicPageProps {
  params: Promise<{ locale: string; section?: string[] }>;
  searchParams: Promise<{ program?: string | string[] }>;
}

async function getCatalog(locale: Locale): Promise<Catalog | null> {
  const base = process.env.HOPER_API_URL ?? 'http://127.0.0.1:4000';
  try {
    const response = await fetch(base + '/api/v1/public/config?locale=' + locale, {
      cache: 'no-store', signal: AbortSignal.timeout(3000),
    });
    return response.ok ? await response.json() as Catalog : null;
  } catch {
    return null;
  }
}

export default async function PublicPage({ params, searchParams }: PublicPageProps) {
  const { locale, section = [] } = await params;
  if (locale !== 'vi' && locale !== 'en') notFound();
  const [page = '', slug] = section;
  if (section.length > 1 && (page !== 'programs' || section.length !== 2)) notFound();
  const vi = locale === 'vi';
  const base = '/' + locale;
  const alternate = '/' + (vi ? 'en' : 'vi') + (page ? '/' + section.join('/') : '');
  const nav = [
    ['programs', vi ? 'Chương trình' : 'Programs'],
    ...Object.entries(sections).map(([path, copy]) => [path, copy[locale][0]]),
  ];
  const trialText = vi ? 'Đăng ký học thử' : 'Request a trial';
  const trial = (program?: string) => <Link className="button public-cta" href={base + '/trial' + (program ? '?program=' + encodeURIComponent(program) : '')}>{trialText}</Link>;
  let content: ReactNode;

  if (!page) {
    content = <>
      <section className="public-hero">
        <div>
          <h1>{vi ? 'Học tiếng Anh trực tuyến cùng Hoper' : 'Learn English online with Hoper'}</h1>
          <p>{vi ? 'Tìm hiểu chương trình và đăng ký một buổi học thử.' : 'Explore the programs and request a trial session.'}</p>
          <div className="public-actions">{trial()}<Link href={base + '/programs'}>{nav[0][1]}</Link></div>
        </div>
      </section>
      <div className="public-grid">
        {(['hoper-method', 'learning-experience', 'teachers'] as const).map(path =>
          <Link className="public-card" key={path} href={base + '/' + path}>{sections[path][locale][0]} <span aria-hidden="true">↗</span></Link>)}
      </div>
    </>;
  } else if (page === 'programs' || page === 'trial') {
    const catalog = await getCatalog(locale);
    const selectedProgram = (await searchParams).program;
    const program = slug && catalog?.programs.find(item => item.slug === slug);
    if (slug && catalog && !program) notFound();
    content = <section className="public-section">
      <h1>{program ? program.label : page === 'trial' ? trialText : nav[0][1]}</h1>
      {!catalog ? <p role="alert">{vi ? 'Chưa tải được chương trình. Vui lòng tải lại trang.' : 'Could not load programs. Please reload the page.'}</p>
        : page === 'trial' ? (
          catalog.accepting_trials && catalog.consent_version
            ? <TrialForm locale={locale} catalog={catalog} initialProgram={typeof selectedProgram === 'string' ? selectedProgram : ''} />
            : <p>{vi ? 'Hiện chưa nhận đăng ký học thử.' : 'Trial registration is currently closed.'}</p>
        ) : program ? <>
          {catalog.demo && <p>{vi ? 'Chương trình mẫu để kiểm thử. Không gửi thông tin thật.' : 'A sample program for testing. Do not submit real information.'}</p>}
          <div className="public-actions">{trial(program.id)}<Link href={base + '/programs'}>{nav[0][1]}</Link></div>
        </> : catalog.programs.length ? <div className="public-grid">
          {catalog.programs.map(item => <Link className="public-card" key={item.id} href={base + '/programs/' + item.slug}>{item.label} <span aria-hidden="true">↗</span></Link>)}
        </div> : <p>{vi ? 'Chưa có chương trình công khai.' : 'No programs are currently published.'}</p>}
    </section>;
  } else if (page === 'privacy') {
    content = <section className="public-section">
      <h1>{vi ? 'Quyền riêng tư' : 'Privacy'}</h1>
      <p>{vi
        ? 'Biểu mẫu học thử chỉ dùng cho kiểm thử nội bộ (trial-demo-v1). Không nhập thông tin thật. Biểu mẫu lưu tên người liên hệ, một email hoặc số điện thoại, chương trình đã chọn, tùy chọn đã nhập và thời điểm đồng ý để kiểm tra quy trình phản hồi yêu cầu.'
        : 'The trial form is for internal testing only (trial-demo-v1). Do not enter real information. It stores the contact name, one email or phone number, the selected program, any optional entries, and the consent time to test trial follow-up.'}</p>
      <Link href={base + '/trial'}>{trialText}</Link>
    </section>;
  } else if (Object.hasOwn(sections, page)) {
    const [title, body] = sections[page as keyof typeof sections][locale];
    content = <section className="public-section"><h1>{title}</h1><p>{body}</p>
      <div className="public-actions">{page !== 'contact' && <Link href={base + '/programs'}>{nav[0][1]}</Link>}{trial()}</div>
    </section>;
  } else {
    notFound();
  }

  return <div className="public-site" lang={locale}>
    <a className="public-skip" href="#public-content">{vi ? 'Đến nội dung chính' : 'Skip to content'}</a>
    <header className="public-header">
      <Link className="public-brand" href={base}>Hoper English</Link>
      <Link href={alternate} hrefLang={vi ? 'en' : 'vi'} lang={vi ? 'en' : 'vi'}>{vi ? 'English' : 'Tiếng Việt'}</Link>
      <nav aria-label={vi ? 'Trang công khai' : 'Public pages'}>
        {nav.map(([path, label]) => <Link key={path} href={base + '/' + path} aria-current={page === path && !slug ? 'page' : undefined}>{label}</Link>)}
      </nav>
    </header>
    <main id="public-content" tabIndex={-1}>{content}</main>
    <footer className="public-footer">
      <Link href={base + '/contact'}>{sections.contact[locale][0]}</Link>
      <Link href={base + '/privacy'}>{vi ? 'Quyền riêng tư' : 'Privacy'}</Link>
      <Link href="/login">{vi ? 'Đăng nhập nhân viên' : 'Staff sign in'}</Link>
    </footer>
  </div>;
}
