# ADR 004: 배포 — AWS Lightsail 인스턴스 + Docker Compose

- **작성일**: 2026-11-30
- **상태**: 확정 (인스턴스 크기는 Q12 검증 후 고정)
- **관련**: ADR 001 (서버 역할), ADR 002 (기술 스택), D-23

## 배경

- 빈 DOCX → PDF 변환에 LibreOffice가 필요하다 (D-22). 서버리스 함수에는 넣기 어렵다.
- Vercel 서버리스 함수는 요청 본문 크기 제한(약 4.5MB)이 있어, 검증에 쓴 11.3MB HWP도 변환할 수 없다.
- 서버에는 저장할 데이터가 없다 (DB 없음, 파일 저장 금지). 서버 한 대로 충분하다.

## 결정

- **AWS Lightsail 인스턴스 한 대**에 Docker Compose로 띄운다. Vercel은 쓰지 않는다.
- 인스턴스: Linux, **메모리 2GB 이상**. 고정 IP를 붙인다.
- 컨테이너 두 개:

```
인터넷 ──443──▶ [caddy]  HTTPS 자동 발급·갱신, 요청 크기 제한
                   │
                   └──3000──▶ [app]  Next.js (화면 + API Route)
                                     + LibreOffice headless + 한글 글꼴
                                     + hwp-convert
```

| 컨테이너 | 이미지 | 역할 |
|---|---|---|
| `caddy` | `caddy:2` | HTTPS, 리버스 프록시, 요청 본문 50MB 제한 |
| `app` | 저장소 `Dockerfile` | Next.js 앱, AI 프록시, HWP → HWPX, DOCX → PDF |

## 구성 요구사항

**Dockerfile (`app`)**
- 지금 `Dockerfile`(`node:22-slim`)에 LibreOffice(`libreoffice-writer`, headless로 실행)와 한글 글꼴(예: `fonts-noto-cjk`, `fonts-nanum`)을 추가한다.
- 빌드 단계와 실행 단계를 나눠 이미지 크기를 줄인다 (multi-stage).

**Caddy**
- `Caddyfile` 예:
  ```
  your-domain.example {
    request_body {
      max_size 50MB
    }
    reverse_proxy app:3000
    log {
      output discard
    }
  }
  ```
- 접근 로그는 남기지 않는다 (`output discard`). 남겨야 하면 경로·상태 코드만 남기고 요청 본문은 절대 남기지 않는다.

**환경 변수**
- `UPSTAGE_API_KEY`, `UPSTAGE_EXTRACT_MODEL`, 임베딩 모델명은 인스턴스의 `.env` 파일에서 Docker Compose로 넘긴다.
- `.env`는 저장소에 올리지 않는다 (`.gitignore`). 저장소에는 `.env.example`만 둔다.

**호출 제한 (D-29)**
- 서버가 한 대이므로 앱 안의 메모리 카운터로 충분하다. Next.js `middleware.ts`에서 `/api/*`에 대해 IP별 1분 고정 창(fixed window)으로 20회를 센다.
- IP는 Caddy가 넘기는 `X-Forwarded-For`의 첫 값을 쓴다. 앱은 Caddy 뒤에서만 받으므로(3000번 비공개) 이 값을 믿어도 된다.
- 넘으면 `429` + `Retry-After: <남은 초>`.
- 기준값은 환경 변수 `RATE_LIMIT_PER_MINUTE=20`.
- Caddy 기본 이미지에는 호출 제한 기능이 없어 앱에서 한다.

**변환 동시 실행 제한**
- LibreOffice와 HWP 변환은 메모리를 많이 쓴다. 앱 안에서 대기열을 두고 **변환은 동시에 2개까지만** 실행한다. 대기 중인 요청도 시간 제한(ADR 003 5장)에 포함한다.
- LibreOffice 임시 파일은 요청마다 새 폴더를 쓰고 응답 직후 지운다 (ADR 001).

**네트워크**
- Lightsail 방화벽: 80, 443만 연다. SSH(22)는 내 IP만 허용한다.
- 3000번은 외부에 열지 않는다 (Caddy만 접근).

**배포·운영**
- 배포: 인스턴스에서 `git pull` → `docker compose up -d --build`. CI/CD 자동화는 MVP 이후.
- 컨테이너는 `restart: unless-stopped`로 재부팅 후 자동 시작한다.
- 서버에 사용자 데이터가 없으므로 백업은 필요 없다. 필요하면 인스턴스 스냅샷만 둔다.
- OS 보안 업데이트는 자동 업데이트(`unattended-upgrades`)를 켠다.

## 저장소 파일

| 파일 | 내용 |
|---|---|
| `Dockerfile` | 3단계 빌드(deps → builder → runner). Next.js standalone + LibreOffice Writer(`libreoffice-writer-nogui`) + `fonts-noto-cjk`·`fonts-nanum`. `node` 사용자로 실행 |
| `docker-compose.yml` | `app` + `caddy`. `app`의 `/tmp`는 tmpfs(메모리, 512MB)라 변환 임시 파일이 디스크에 남지 않는다. 3000번은 외부에 열지 않음 |
| `Caddyfile` | `{$DOMAIN}`, 요청 50MB 제한, 프록시 시간 제한 90초, 보안 헤더, 접근 로그 끔 |
| `.env.example` | `DOMAIN`, Upstage 키·모델명, `CONVERT_CONCURRENCY` |
| `.dockerignore` | `.env`, 테스트·임시 파일, `docs`를 이미지에서 제외 |
| `next.config.mjs` | `output: 'standalone'` |

## 처음 설치 절차

1. Lightsail에서 Linux 인스턴스(2GB 이상) 생성 → 고정 IP 연결 → 방화벽에서 80·443 열기, 22는 내 IP만.
2. 도메인 A 레코드를 고정 IP로 지정.
3. 인스턴스에 Docker와 Docker Compose 플러그인 설치.
4. `git clone` → `cp .env.example .env` → 값 채우기.
5. `docker compose up -d --build`. Caddy가 처음 요청 때 HTTPS 인증서를 받는다.
6. 확인: `https://<도메인>` 접속, `docker compose logs app`에 요청 내용이 찍히지 않는지 확인.

## 결과

- 앱, AI 프록시, 변환이 서버 한 대에 모인다.
- 요청 크기·실행 시간 제한을 직접 정할 수 있다.
- HTTPS, 업데이트, 재시작 같은 운영을 직접 해야 한다.
- 동시 사용자가 많으면 변환이 느려진다. 공모전 시연 규모에서는 문제없다고 보고, 필요하면 인스턴스를 키운다.
