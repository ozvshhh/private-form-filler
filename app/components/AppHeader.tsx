'use client';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import LogoMark from './LogoMark';

export function Logo() {
  return (
    <Link href="/" className="logo">
      <LogoMark />
      private-form-filler
    </Link>
  );
}

export function PrivacyBadge() {
  return (
    <span className="privacy-badge">
      <Lock size={14} strokeWidth={2} />
      개인정보는 외부로 전송되지 않으며, 사용자 기기 안에서만 사용됩니다
    </span>
  );
}

export default function AppHeader({ demo, children }: { demo?: boolean; children?: React.ReactNode }) {
  return (
    <header className="app-header">
      <Logo />
      {demo && <span className="badge badge-demo">체험 중</span>}
      <PrivacyBadge />
      <div className="header-spacer" />
      {children && <div className="header-actions">{children}</div>}
    </header>
  );
}
