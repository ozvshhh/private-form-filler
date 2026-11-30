import type { Metadata } from 'next';
import './globals.css';
import AppShell from './components/AppShell';

export const metadata: Metadata = {
  title: 'private-form-filler',
  description: '빈 양식을 올리면 AI가 입력 칸을 찾고, 전에 입력한 내 정보를 알맞은 칸에 채워 주는 서비스',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
