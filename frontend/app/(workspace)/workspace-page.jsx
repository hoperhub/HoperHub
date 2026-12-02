import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { backendGet, publicConfig } from '../../server-api.js';
import { homeFor } from '../../client-api.js';
import { WorkspaceShell } from './shell.jsx';

export async function WorkspacePage({ space, params }) {
  const { parts = [] } = await params;
  if (parts.length > (space === 'parent' ? 4 : 3)) notFound();
  const session = (await cookies()).get('hoper_session')?.value;
  if (!session || !/^[A-Za-z0-9_-]{43}$/.test(session)) redirect('/login');
  const response = await backendGet('/api/v1/auth/me','hoper_session=' + session);
  if (response.status === 401) redirect('/login');
  if (!response.ok) throw new Error('Không tải được tài khoản Hoper Hub.');
  const account = await response.json();
  const home = homeFor(account.role);
  if ('/' + space !== home) redirect(home);
  const path = [home,...parts.map(encodeURIComponent)].join('/');
  return <WorkspaceShell account={account} config={await publicConfig()} path={path}/>;
}
