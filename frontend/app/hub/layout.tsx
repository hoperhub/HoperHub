import type { ReactNode } from 'react';
import { WorkspaceLayout } from '../workspace/workspace-layout';

export default function HubLayout({ children }: { children: ReactNode }) {
  return <WorkspaceLayout area="hub">{children}</WorkspaceLayout>;
}
