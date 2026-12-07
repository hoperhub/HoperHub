import { notFound } from 'next/navigation';
import { AcademicWorkspace } from '../../../academic/workspace';

export default async function TeacherAcademic({ params, searchParams }: {
  params: Promise<{ academic: string; record?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { academic, record } = await params;
  if ((academic !== 'classes' && academic !== 'schedule') || (record && record.length !== 1)) notFound();
  return <AcademicWorkspace area={academic} id={record?.[0]} teacher search={await searchParams} />;
}
