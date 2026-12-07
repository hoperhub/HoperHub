import { Crm } from './crm';
import { workspaceRole } from '../workspace/access';

export async function AdmissionsWorkspace({ kind, id, teacher = false, leadId }: {
  kind: 'leads' | 'trials'; id?: string; teacher?: boolean; leadId?: string;
}) {
  const role = await workspaceRole();
  if (!role) return <section className="panel"><h1>Dịch vụ chưa sẵn sàng</h1></section>;
  const allowed = role === 'admin' || (teacher ? role === 'teacher'
    : ['ceo', 'admissions'].includes(role) || (kind === 'trials' && role === 'academic'));
  if (!allowed) return <section className="panel"><h1>Bạn không có quyền vào trang này</h1></section>;
  return <Crm key={kind + ':' + (id ?? leadId ?? '')} kind={kind} id={id} leadId={leadId} role={role} />;
}
