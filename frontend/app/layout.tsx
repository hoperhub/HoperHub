import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './site.css';

export const metadata: Metadata = {
  title: 'Hoper Hub',
  description: 'Không gian làm việc Hoper Hub',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body><div className="shell">{children}</div></body>
    </html>
  );
}
