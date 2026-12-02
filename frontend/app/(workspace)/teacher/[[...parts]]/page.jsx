import { WorkspacePage } from '../../workspace-page.jsx';
export const metadata = { title: { absolute:'Hoper Hub' } };
export default function Page({ params }) { return <WorkspacePage space="teacher" params={params}/>; }
