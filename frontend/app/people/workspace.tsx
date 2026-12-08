import { workspaceRole } from '../workspace/access';
import { Directory, type DirectoryKind } from './directory';

export async function PeopleWorkspace({ kind, id, self = false }: { kind: DirectoryKind; id?: string; self?: boolean }) {
  const role = await workspaceRole();
  if (!role) return <section className="panel"><h1>Dịch vụ chưa sẵn sàng</h1></section>;
  const allowed = role === 'admin' || (self ? role === 'teacher' : ['ceo', 'academic', 'admissions'].includes(role)
    && (kind !== 'guardians' || role !== 'academic'));
  if (!allowed) return <section className="panel"><h1>Bạn không có quyền vào trang này</h1></section>;
  return <Directory key={kind + ':' + (id ?? '')} kind={kind} id={id} role={role} />;
}
