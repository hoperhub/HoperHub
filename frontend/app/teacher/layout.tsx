import type { ReactNode } from 'react';
import { WorkspaceLayout } from '../workspace/workspace-layout';

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return <WorkspaceLayout area="teacher">{children}</WorkspaceLayout>;
}
