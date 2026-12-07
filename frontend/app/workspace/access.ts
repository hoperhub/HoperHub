import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export type Area = 'hub' | 'teacher';
export type Actor = { id: string; name: string; role: string; state: string };

export const readActor = cache(async (area?: Area): Promise<{ status: number; actor?: Actor }> => {
  const token = (await cookies()).get('hoper_session')?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) redirect('/login');
  const api = process.env.HOPER_API_URL ?? 'http://127.0.0.1:4000';
  let response: Response;
  try {
    response = await fetch(api + '/api/v1/' + (area ? 'workspace/' + area : 'auth/me'), {
      cache: 'no-store', redirect: 'error', headers: { Cookie: 'hoper_session=' + token },
    });
  } catch {
    return { status: 503 };
  }
  if (response.status === 401) redirect('/login');
  if (!response.ok) return { status: response.status };
  return { status: response.status, actor: await response.json() as Actor };
});

export async function workspaceRole() {
  return (await readActor()).actor?.role ?? null;
}
