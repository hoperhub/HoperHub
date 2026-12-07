import { workspaceRole } from '../../workspace/access';
import { Accounts } from './accounts';

export default async function AccountsPage() {
  if (await workspaceRole() !== 'admin') {
    return <section className="panel"><h1>Bạn không có quyền quản lý tài khoản</h1></section>;
  }
  return <Accounts />;
}
