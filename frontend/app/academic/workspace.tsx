import { workspaceRole } from '../workspace/access';
import { Academic, type Area } from './academic';

export async function AcademicWorkspace({ area, id, teacher, search }: { area: Area; id?: string; teacher?: boolean; search?: Record<string, string | string[] | undefined> }) {
  const role = await workspaceRole();
  if (!role) return <section className="panel"><h1>Dịch vụ chưa sẵn sàng</h1></section>;
  const allowed = role === 'admin' || (teacher ? role === 'teacher' : ['ceo', 'academic'].includes(role)
    || (role === 'admissions' && area !== 'schedule'));
  if (!allowed) return <section className="panel"><h1>Bạn không có quyền vào trang này</h1></section>;
  const query = new URLSearchParams();
  if (area === 'schedule' && !id) {
    if (search?.incomplete === 'true') query.set('incomplete', 'true');
    if (!teacher && typeof search?.class_id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(search.class_id)) {
      query.set('class_id', search.class_id);
    }
  }
  return <Academic key={area + ':' + (id ?? '') + ':' + query} area={area} id={id} role={role} initialQuery={query.toString()} />;
}
