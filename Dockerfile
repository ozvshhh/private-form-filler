# ADR 004: Lightsail 배포용 이미지
# - Next.js standalone 빌드
# - LibreOffice(headless) + 한글 글꼴: 빈 DOCX → PDF 변환용 (D-22)

# ── 1. 의존성 설치 ─────────────────────────────
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ── 2. 빌드 ────────────────────────────────────
FROM node:22-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ── 3. 실행 ────────────────────────────────────
FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# LibreOffice Writer(화면 없는 버전)와 한글 글꼴
# - fonts-noto-cjk: 본고딕/본명조 계열 (맑은 고딕·바탕 대체)
# - fonts-nanum: 나눔고딕/나눔명조
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      libreoffice-writer-nogui \
      fonts-noto-cjk \
      fonts-nanum \
      fontconfig \
 && fc-cache -f \
 && apt-get clean \
 && rm -rf /var/lib/apt/lists/*

# standalone 산출물 + 정적 파일 + public(rhwp_bg.wasm 포함)
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

# LibreOffice는 HOME 아래에 사용자 프로필을 만든다.
# 변환 코드는 요청마다 -env:UserInstallation=file:///tmp/<요청별 폴더> 를 넘기고 끝나면 지운다 (ADR 001).
ENV HOME=/tmp
USER node

EXPOSE 3000
CMD ["node", "server.js"]
