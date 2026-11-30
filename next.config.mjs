/** @type {import('next').NextConfig} */
const nextConfig = {
  // Docker 이미지용 최소 실행 파일 (ADR 004)
  output: 'standalone',
  // hwp-convert 등 ESM 패키지 대응
  transpilePackages: ['hwp-convert'],
  // 브라우저에서만 동작하는 패키지 (SSR에서 document 접근 방지)
  serverExternalPackages: ['pdfjs-dist', 'mammoth'],
};

export default nextConfig;
