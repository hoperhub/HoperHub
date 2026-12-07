import { workspaceRole } from '../workspace/access';
import { Finance, type FinanceArea } from './finance';

export async function FinanceWorkspace({ area, id }: { area: FinanceArea; id?: string }) {
  const role = await workspaceRole();
  if (!role) return <section className="panel"><h1>Dịch vụ chưa sẵn sàng</h1></section>;
  if (!['admin', 'ceo', 'finance'].includes(role)) return <section className="panel"><h1>Bạn không có quyền vào trang này</h1></section>;
  return <Finance key={area + ':' + (id ?? '')} area={area} id={id} canApprove={role !== 'finance'} />;
}
