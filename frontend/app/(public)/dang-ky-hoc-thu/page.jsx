import { publicConfig } from '../../../server-api.js';
import { TrialForm } from '../forms.jsx';

export const metadata = { title:'Đăng ký học thử' };
export default async function TrialPage({ searchParams }) {
  const [{ programs }, query] = await Promise.all([publicConfig(), searchParams]);
  const source = [query.utm_source, query.source].find(value => typeof value === 'string' && value) || 'website';
  return <div className="public-width public-section public-form">
    <div><h1>Đăng ký học thử</h1><p className="intro">Để lại thông tin liên hệ để đội ngũ Hoper trao đổi và hẹn thời gian phù hợp.</p></div>
    <section className="panel"><h2>Thông tin đăng ký</h2>
      <TrialForm programs={programs} program={query.program} source={source.slice(0,100)}/>
    </section>
  </div>;
}
