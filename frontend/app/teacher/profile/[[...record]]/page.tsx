import { notFound } from 'next/navigation';
import { PeopleWorkspace } from '../../../people/workspace';

export default async function TeacherProfile({ params }: { params: Promise<{ record?: string[] }> }) {
  const { record } = await params;
  if (record && record.length !== 1) notFound();
  return <PeopleWorkspace kind="teachers" id={record?.[0]} self />;
}
