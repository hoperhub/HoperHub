import { notFound } from 'next/navigation';
import { AdmissionsWorkspace } from '../../../admissions/workspace';

export default async function TeacherTrials({ params }: { params: Promise<{ record?: string[] }> }) {
  const { record } = await params;
  if (record && record.length !== 1) notFound();
  return <AdmissionsWorkspace kind="trials" id={record?.[0]} teacher />;
}
