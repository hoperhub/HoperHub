import { notFound } from 'next/navigation';
import { AdmissionsWorkspace } from '../../../admissions/workspace';

export default async function Leads({ params }: { params: Promise<{ record?: string[] }> }) {
  const { record } = await params;
  if (record && record.length !== 1) notFound();
  return <AdmissionsWorkspace kind="leads" id={record?.[0]} />;
}
