/** 로고 마크 "잠긴 서류" — public/logo.svg, app/icon.svg와 같은 그림. 색은 DESIGN.md 11장. */
export default function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect x="0.5" y="0.5" width="47" height="47" rx="11.5" fill="#191F28" stroke="#333D4B" />
      <path d="M18.5 20v-4a5.5 5.5 0 0 1 11 0v4" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <rect x="12" y="19" width="24" height="20" rx="4" fill="#FFFFFF" />
      <rect x="16.5" y="25" width="15" height="3" rx="1.5" fill="#3182F6" />
      <rect x="16.5" y="31" width="9" height="3" rx="1.5" fill="#D1D6DB" />
    </svg>
  );
}
