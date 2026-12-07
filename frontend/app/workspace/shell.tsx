'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Actor, Area } from './access';
import { ListStateProvider } from './list-state';
import { Button, Dialog } from './ui';
import { SignOut } from '../workspace-sign-out';

const paths = {
  home: 'M3 11l9-8 9 8 M5 10v10h5v-6h4v6h5V10',
  plus: 'M12 5v14M5 12h14',
  leads: 'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h4',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
  people: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M20 21v-2a4 4 0 0 0-3-4 M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z M16 4a3.5 3.5 0 0 1 0 7',
  person: 'M5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  book: 'M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3z M12 7v14',
  class: 'M3 4h18v13H3z M8 21h8 M12 17v4 M7 9h10 M7 13h6',
  enroll: 'M5 3h14v18H5z M8 12l3 3 5-6',
  money: 'M3 6h18v12H3z M3 10h18 M7 14h4',
  chart: 'M4 4v16h16 M8 16v-3 M12 16V8 M16 16v-6',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  close: 'M6 6l12 12 M18 6 6 18',
  chevron: 'm6 9 6 6 6-6',
};
type IconName = keyof typeof paths;
type Item = { href: string; label: string; icon: IconName; roles?: string[] };
type Group = { label: string; icon: IconName; items: Item[] };

export function Icon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

const teaching = ['ceo', 'academic', 'admissions'];
const admissions = ['ceo', 'admissions'];
const finance = ['ceo', 'finance'];
const hubGroups: Group[] = [
  { label: 'Trang chủ', icon: 'home', items: [{ href: '/hub', label: 'Tổng quan', icon: 'home' }] },
  { label: 'Lịch', icon: 'calendar', items: [{ href: '/hub/schedule', label: 'Lịch học', icon: 'calendar', roles: ['ceo', 'academic'] }] },
  { label: 'Công việc', icon: 'enroll', items: [{ href: '/hub/tasks', label: 'Công việc', icon: 'enroll' }] },
  { label: 'Học vụ', icon: 'people', items: [
    { href: '/hub/students', label: 'Học viên', icon: 'people', roles: teaching },
    { href: '/hub/parents', label: 'Người giám hộ', icon: 'person', roles: admissions },
    { href: '/hub/teachers', label: 'Giáo viên', icon: 'person', roles: teaching },
    { href: '/hub/classes', label: 'Lớp học', icon: 'class', roles: teaching },
    { href: '/hub/catalog', label: 'Chương trình và trình độ', icon: 'book', roles: teaching },
    { href: '/hub/enrollments', label: 'Ghi danh', icon: 'enroll', roles: teaching },
  ] },
  { label: 'Tuyển sinh', icon: 'leads', items: [
    { href: '/hub/leads', label: 'Hồ sơ tuyển sinh', icon: 'leads', roles: admissions },
    { href: '/hub/trials', label: 'Lịch học thử', icon: 'calendar', roles: teaching },
  ] },
  { label: 'Tài chính', icon: 'money', items: [
    { href: '/hub/invoices', label: 'Hóa đơn', icon: 'leads', roles: finance },
    { href: '/hub/payments', label: 'Khoản thu', icon: 'money', roles: finance },
    { href: '/hub/tuition-plans', label: 'Bảng học phí', icon: 'book', roles: finance },
  ] },
  { label: 'Phân tích', icon: 'chart', items: [{ href: '/hub/reports', label: 'Báo cáo', icon: 'chart', roles: [...teaching, 'finance'] }] },
  { label: 'Quản trị', icon: 'person', items: [{ href: '/hub/accounts', label: 'Tài khoản', icon: 'person', roles: ['admin'] }] },
];
const teacherGroups: Group[] = [
  { label: 'Trang chủ', icon: 'home', items: [{ href: '/teacher', label: 'Tổng quan', icon: 'home' }] },
  { label: 'Lịch', icon: 'calendar', items: [
    { href: '/teacher/schedule', label: 'Lịch dạy', icon: 'calendar' },
    { href: '/teacher/trials', label: 'Lịch học thử', icon: 'book' },
  ] },
  { label: 'Học vụ', icon: 'class', items: [
    { href: '/teacher/classes', label: 'Lớp của tôi', icon: 'class' },
    { href: '/teacher/profile', label: 'Hồ sơ giáo viên', icon: 'person' },
  ] },
];
const roles: Record<string, string> = {
  admin: 'Quản trị kỹ thuật', ceo: 'Quản lý', academic: 'Học vụ',
  admissions: 'Tuyển sinh', finance: 'Tài chính', teacher: 'Giáo viên',
};
const desktopQuery = '(min-width: 1024px)';

function TaskShortcuts({ onNavigate }: { onNavigate?: () => void }) {
  const params = useSearchParams();
  const path = usePathname();
  const active = path === '/hub/tasks' && !params.has('student') && !params.has('create');
  const options = [
    { key: '', value: '', label: 'Việc của tôi', icon: 'enroll' },
    { key: 'due', value: 'today', label: 'Hôm nay', icon: 'calendar' },
    { key: 'due', value: 'upcoming', label: 'Sắp tới', icon: 'calendar' },
    { key: 'due', value: 'overdue', label: 'Quá hạn', icon: 'leads' },
    { key: 'status', value: 'done', label: 'Đã hoàn thành', icon: 'enroll' },
  ] as const;
  return options.map(({ key, value, label, icon }) => (
    <Link key={value} href={key ? '/hub/tasks?' + key + '=' + value : '/hub/tasks'} prefetch={false} onNavigate={onNavigate}
      aria-current={active && (key ? params.get(key) === value : !params.has('due') && !params.has('status')) ? 'page' : undefined}>
      <Icon name={icon} />{label}
    </Link>
  ));
}

function SidebarGroup({ group, current, pathname, onNavigate }: {
  group: Group; current?: Item; pathname: string; onNavigate?: () => void;
}) {
  return <div className="nav-group">
    <p>{group.label}</p>
    {group.items[0]?.href === '/hub/tasks' ? <Suspense><TaskShortcuts onNavigate={onNavigate} /></Suspense>
      : group.items.map(item => <Link href={item.href} prefetch={false} key={item.href} onNavigate={onNavigate}
      aria-current={current === item ? (pathname === item.href ? 'page' : 'location') : undefined}>
      <Icon name={item.icon} />{item.label}
    </Link>)}

  </div>;
}

function NavigationRail({ home, groups, selected, initials, openAccount }: {
  home: string; groups: Group[]; selected: Group; initials: string; openAccount: () => void;
}) {
  return <aside className="navigation-rail">
    <Link href={home} className="rail-brand" aria-label="Hoper Hub"><span className="brand-mark" aria-hidden="true">H</span></Link>
    <nav aria-label="Không gian làm việc">
      {groups.map(group => <Link key={group.label} href={group.items[0].href} prefetch={false}
        aria-label={group.label} aria-current={group === selected ? 'location' : undefined}>
        <Icon name={group.icon} /><span className="nav-tooltip" aria-hidden="true">{group.label}</span>
      </Link>)}
    </nav>
    <Button variant="ghost" className="rail-account" aria-label="Mở menu tài khoản" onClick={openAccount}>
      <span className="account-avatar" aria-hidden="true">{initials}</span>
    </Button>
  </aside>;
}

export function AppShell({ actor, area, children }: { actor: Actor; area: Area; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const account = useRef<HTMLDetailsElement>(null);
  const accountTrigger = useRef<HTMLElement>(null);
  const home = '/' + area;
  const preference = 'hoper-sidebar-' + actor.id + '-' + area;
  const groups = (area === 'hub' ? hubGroups : teacherGroups).map(group => ({
    ...group, items: group.items.filter(item => actor.role === 'admin' || !item.roles || item.roles.includes(actor.role)),
  })).filter(group => group.items.length);
  const active = (item: Item) => pathname === item.href || (item.href !== home && pathname.startsWith(item.href + '/'));
  const selected = groups.find(group => group.items.some(active)) ?? groups[0];
  const current = selected.items.find(active);
  const isDetail = current && pathname !== current.href;
  const initials = actor.name.trim().split(/\s+/).slice(-2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase('vi');

  useEffect(() => {
    try { setCollapsed(sessionStorage.getItem(preference) === 'collapsed'); } catch {}
  }, [preference]);
  useEffect(() => {
    drawer.current?.close();
    if (account.current) account.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia(desktopQuery);
    const closeDrawer = () => { if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener('change', closeDrawer);
    return () => desktop.removeEventListener('change', closeDrawer);
  }, []);

  function toggleSidebar() {
    setCollapsed(!collapsed);
    try { sessionStorage.setItem(preference, collapsed ? 'expanded' : 'collapsed'); } catch {}
  }

  return <div className="workspace-frame" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
    <a href="#workspace-content" className="workspace-skip">Đến nội dung chính</a>
    <NavigationRail home={home} groups={groups} selected={selected} initials={initials} openAccount={() => {
      if (account.current) account.current.open = true;
      accountTrigger.current?.focus();
    }} />
    <aside className="workspace-sidebar" id="workspace-sidebar">
      <Link href={home} className="workspace-brand"><span className="workspace-brand-name">Hoper Hub
        <small>Quản lý đào tạo</small></span></Link>
      <nav className="workspace-nav" aria-label="Điều hướng chính">
        {(area === 'hub' && pathname === home ? groups : [selected]).map(group =>
          <SidebarGroup key={group.label} group={group} current={current} pathname={pathname} />)}
      </nav>
    </aside>
    <div className="workspace-body">
      <header className="workspace-topbar">
        <div className="topbar-start">
          <Button variant="ghost" className="desktop-sidebar-toggle" aria-controls="workspace-sidebar" aria-expanded={!collapsed}
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'} onClick={toggleSidebar}><Icon name="menu" /></Button>
          <Button variant="ghost" className="drawer-trigger" ref={trigger} aria-label="Mở điều hướng"
            aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><Icon name="menu" /></Button>
          <nav aria-label="Đường dẫn" className="breadcrumbs">
            {selected.label !== 'Trang chủ' && selected.label !== current?.label &&
              <><span>{selected.label}</span><span aria-hidden="true">/</span></>}
            {isDetail ? <><Link href={current.href}>{current.label}</Link><span aria-hidden="true">/</span><span aria-current="page">Chi tiết</span></>
              : <span aria-current="page">{current?.label ?? 'Trang làm việc'}</span>}
          </nav>
        </div>
        <div className="topbar-actions">
        {area === 'hub' && <Link className="button topbar-create" href="/hub/tasks?create=1" aria-label="Tạo việc mới">
          <Icon name="plus" /><span>Tạo việc</span>
        </Link>}
        <details className="workspace-account" ref={account} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }} onKeyDown={event => {
          if (event.key === 'Escape' && account.current?.open) {
            account.current.open = false;
            accountTrigger.current?.focus();
          }
        }}>
          <summary ref={node => { accountTrigger.current = node; }} aria-label={'Tài khoản ' + actor.name}>
            <span className="account-avatar" aria-hidden="true">{initials}</span>
            <span className="account-name"><strong>{actor.name}</strong><small>{roles[actor.role] ?? actor.role}</small></span>
            <Icon name="chevron" />
          </summary>
          <div className="account-popover">
            <strong>{actor.name}</strong><p>{roles[actor.role] ?? actor.role} · {actor.state === 'active' ? 'Đang hoạt động' : actor.state}</p>
            {actor.role === 'admin' && <Link href={area === 'hub' ? '/teacher' : '/hub'} prefetch={false}>
              {area === 'hub' ? 'Không gian giáo viên' : 'Không gian quản trị'}
            </Link>}
            {area === 'teacher' && <Link href="/teacher/profile" prefetch={false}>{actor.role === 'admin' ? 'Hồ sơ giáo viên' : 'Hồ sơ của tôi'}</Link>}
            <SignOut />
          </div>
        </details>
        </div>
      </header>
      <main id="workspace-content" tabIndex={-1} className="workspace-content"><ListStateProvider key={actor.id + actor.role}>{children}</ListStateProvider></main>
    </div>
    <Dialog className="workspace-drawer" aria-label="Điều hướng Hoper Hub" ref={drawer} onClose={() => trigger.current?.focus()}>
      <div className="drawer-heading"><span className="workspace-brand"><span className="brand-mark" aria-hidden="true">H</span> Hoper Hub</span>
        <Button variant="ghost" onClick={() => drawer.current?.close()} aria-label="Đóng điều hướng"><Icon name="close" /></Button></div>
      <nav className="workspace-nav" aria-label="Điều hướng chính">
        {groups.map(group => <SidebarGroup key={group.label} group={group} current={current} pathname={pathname}
          onNavigate={() => drawer.current?.close()} />)}
      </nav>
    </Dialog>
  </div>;
}
