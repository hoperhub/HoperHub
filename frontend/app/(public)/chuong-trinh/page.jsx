import { publicConfig } from '../../../server-api.js';
import { ProgramCards } from '../programs.jsx';

export const metadata = { title:'Chương trình' };
export default async function ProgramsPage() {
  const { programs } = await publicConfig();
  return <section className="public-width public-section"><h1>Chương trình tiếng Anh</h1>
    <p className="intro">Chọn chương trình quan tâm để đội ngũ Hoper tư vấn và hẹn buổi học thử.</p>
    <ProgramCards programs={programs}/>
  </section>;
}
