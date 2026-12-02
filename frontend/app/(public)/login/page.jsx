import { publicConfig } from '../../../server-api.js';
import { LoginForm } from '../forms.jsx';

export const metadata = { title:'Đăng nhập' };
export default async function LoginPage({ searchParams }) {
  const [{ demo }, query] = await Promise.all([publicConfig(), searchParams]);
  return <LoginForm demo={demo} activated={Object.hasOwn(query, 'activated')}/>;
}
