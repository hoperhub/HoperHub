import Link from 'next/link';
import type { ReactNode } from 'react';
import { readActor, type Area } from './access';
import { AppShell } from './shell';
import { SignOut } from '../workspace-sign-out';
import '../admissions/crm.css';
import './tokens.css';
import './workspace.css';

export async function WorkspaceLayout({ area, children }: { area: Area; children: ReactNode }) {
  const { actor, status } = await readActor(area);
  if (!actor) {
    return <main className="panel">
      <h1>{status === 403 ? 'Bạn không có quyền vào trang này' : 'Dịch vụ chưa sẵn sàng'}</h1>
      {status === 403 ? <>
        <Link href={area === 'hub' ? '/teacher' : '/hub'}>Về khu vực làm việc của bạn</Link>
        <SignOut />
      </> : <p>Vui lòng tải lại trang sau.</p>}
    </main>;
  }
  return <AppShell actor={actor} area={area}>{children}</AppShell>;
}
