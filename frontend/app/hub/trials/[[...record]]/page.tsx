import { notFound } from 'next/navigation';
import { AdmissionsWorkspace } from '../../../admissions/workspace';

export default async function Trials({ params, searchParams }: {
  params: Promise<{ record?: string[] }>; searchParams: Promise<{ lead_id?: string | string[] }>;
}) {
  const { record } = await params;
  if (record && record.length !== 1) notFound();
  const { lead_id } = await searchParams;
  const leadId = !record && typeof lead_id === 'string' && /^[0-9a-f-]{36}$/i.test(lead_id) ? lead_id : undefined;
  return <AdmissionsWorkspace kind="trials" id={record?.[0]} leadId={leadId} />;
}
