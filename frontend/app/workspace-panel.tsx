import { readActor, type Area } from './workspace/access';
import { PageContainer, PageHeader } from './workspace/ui';
import { Reporting } from './reporting/reporting';


export async function WorkspacePanel({ area }: { area: Area }) {
  const { actor } = await readActor(area);
  if (!actor) return null;
  const title = area === 'teacher' ? 'Không gian giáo viên'
    : actor.role === 'admin' ? 'Quản trị hệ thống' : 'Tổng quan';
  return <PageContainer className="workspace-overview">
    <PageHeader title={area === 'hub' ? 'Xin chào, ' + actor.name : title}
      description={area === 'hub' ? title : 'Xin chào, ' + actor.name + '.'} />
    <Reporting role={actor.role} dashboard />
  </PageContainer>;
}
