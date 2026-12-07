import { notFound } from 'next/navigation';
import { PeopleWorkspace } from '../../../people/workspace';
import { AcademicWorkspace } from '../../../academic/workspace';
import { FinanceWorkspace } from '../../../finance/workspace';
import { workspaceRole } from '../../../workspace/access';
import { Reporting } from '../../../reporting/reporting';
import { TaskPage, Tasks } from '../../../tasks/tasks';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function PeoplePage({ params, searchParams }: {
  params: Promise<{ directory: string; record?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { directory, record } = await params;
  if (record && record.length !== 1) notFound();
  if (directory === 'tasks') {
    const role = await workspaceRole();
    if (!role || !['admin', 'ceo', 'academic', 'admissions', 'finance'].includes(role)) notFound();
    if (record) {
      if (!uuid.test(record[0])) notFound();
      return <TaskPage id={record[0]} />;
    }
    const { student, due, status, create } = await searchParams;
    if (student !== undefined && (typeof student !== 'string' || !uuid.test(student))) notFound();
    const deadline = typeof due === 'string' ? due : undefined;
    const completed = status === 'done';
    const creating = create === '1';
    return <Tasks key={JSON.stringify([student, deadline, completed, creating])} student={student} due={deadline}
      completed={completed} creating={creating} manager={role === 'admin' || role === 'ceo'} />;
  }
  if (directory === 'reports' && !record) {
    const role = await workspaceRole();
    if (!role || !['admin', 'ceo', 'academic', 'admissions', 'finance'].includes(role)) {
      return <section className="panel"><h1>Bạn không có quyền xem báo cáo</h1></section>;
    }
    const { section } = await searchParams;
    const selected = typeof section === 'string' ? section : undefined;
    return <Reporting key={selected ?? ''} role={role} initialSection={selected} />;
  }
  if (directory === 'tuition-plans' || directory === 'invoices' || directory === 'payments') {
    return <FinanceWorkspace area={directory} id={record?.[0]} />;
  }
  if (directory === 'catalog' && !record) return <AcademicWorkspace area="catalog" />;
  if (directory === 'classes' || directory === 'schedule' || directory === 'enrollments') {
    return <AcademicWorkspace area={directory} id={record?.[0]} search={await searchParams} />;
  }
  if (!['students', 'parents', 'teachers'].includes(directory)) notFound();
  const kind = directory === 'students' ? 'students' : directory === 'parents' ? 'guardians' : 'teachers';
  return <PeopleWorkspace kind={kind} id={record?.[0]} />;
}
