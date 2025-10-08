# Docskan 배포 가이드

**버전**: v2.0.0 (Phase 2-4 포함)  
**최종 업데이트**: 2025-10-08

---

## 📋 배포 체크리스트

### 사전 준비 ✅

- [ ] Supabase 계정 및 프로젝트
- [ ] AWS 계정 및 S3 버킷
- [ ] Vercel 계정
- [ ] Paddle 계정 (결제 기능 사용 시)
- [ ] OpenAI API 키 (AI 기능 사용 시)
- [ ] 도메인 (선택사항)

---

## 1️⃣ Supabase 설정

### 1.1 프로젝트 생성

```bash
# 1. https://supabase.com 접속
# 2. "New Project" 클릭
# 3. 프로젝트 이름: docskan
# 4. Database 비밀번호 설정
# 5. 지역 선택: 가장 가까운 위치
# 6. "Create new project" 클릭
```

### 1.2 데이터베이스 스키마 실행

SQL Editor에서 순서대로 실행:

```sql
-- 1. Phase 1: 기본 스키마
-- File: supabase-schema.sql
-- (sessions, uploads 테이블)

-- 2. Phase 1: Jobs Queue
-- File: supabase-jobs-schema.sql
-- (jobs 테이블)

-- 3. Phase 2: User & Billing
-- File: backend/supabase-phase2-schema.sql
-- (users, plans, billing 테이블)

-- 4. Phase 4: Events & Analytics
-- File: backend/supabase-events-schema.sql
-- (events 테이블, 메트릭 함수들)
```

### 1.3 Supabase Auth 활성화

```bash
# Supabase Dashboard에서:
# 1. Authentication → Settings
# 2. Email Auth 활성화
# 3. Enable email confirmations: false (개발용) 또는 true (프로덕션)
# 4. Site URL 설정: https://yourdomain.com
```

### 1.4 API Keys 복사

```bash
# Settings → API
# 복사할 키:
# - URL: https://xxx.supabase.co
# - anon public key: eyJhbGci...
# - service_role key: eyJhbGci...
```

---

## 2️⃣ AWS S3 설정

### 2.1 S3 버킷 생성

```bash
aws s3 mb s3://docskan-temp --region ap-northeast-1
```

### 2.2 CORS 설정

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "POST", "GET"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": ["ETag"]
  }
]
```

### 2.3 Lifecycle Rule 설정

```bash
# AWS Console → S3 → docskan-temp
# Management → Lifecycle rules → Create rule
# 
# Rule name: temp-files-cleanup
# Expire current versions: 1 day
```

### 2.4 IAM 사용자 및 Access Key

```bash
# IAM 사용자 생성
aws iam create-user --user-name docskan-uploader

# S3 권한 부여
aws iam attach-user-policy \
  --user-name docskan-uploader \
  --policy-arn arn:aws:iam::aws:policy/AmazonS3FullAccess

# Access Key 생성
aws iam create-access-key --user-name docskan-uploader

# 출력된 AccessKeyId와 SecretAccessKey 복사
```

---

## 3️⃣ Paddle 설정 (Phase 2 필수)

### 3.1 Paddle 계정 생성

```bash
# 1. https://paddle.com 접속
# 2. 계정 생성
# 3. Sandbox 모드로 시작 (테스트용)
```

### 3.2 제품 및 플랜 생성

```bash
# Paddle Dashboard에서:
# 
# Product 1: Docskan Pro
# - Price: $9.99/month, $99/year
# - Plan ID: pri_01xxx (복사)
#
# Product 2: Docskan Business
# - Price: $49.99/month, $499/year
# - Plan ID: pri_02xxx (복사)
```

### 3.3 Webhook 설정

```bash
# Paddle Dashboard → Developer Tools → Notifications
# 
# Webhook URL: https://api.docskan.com/api/billing/paddle-webhook
# Events:
#   - subscription.created
#   - subscription.updated
#   - subscription.canceled
#   - payment.succeeded
#   - payment.failed
```

### 3.4 API Keys 복사

```bash
# Settings → API Keys
# - Vendor ID
# - Vendor Auth Code (API key)
# - Public Key (webhook verification)
```

---

## 4️⃣ Vercel 배포

### 4.1 Backend 배포

```bash
# Vercel CLI 설치
npm i -g vercel

# Backend 배포
cd backend
vercel --prod

# 프로젝트 설정 시:
# - Framework Preset: Other
# - Build Command: (비워두기)
# - Output Directory: (비워두기)
```

### 4.2 환경 변수 설정

Vercel Dashboard → Settings → Environment Variables:

```env
# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_KEY=eyJ...

# AWS S3
S3_BUCKET=docskan-temp
S3_REGION=ap-northeast-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...

# Paddle
PADDLE_API_KEY=...
PADDLE_PUBLIC_KEY=...
PADDLE_WEBHOOK_SECRET=...

# Workers
CRON_SECRET=<random-32-bytes>
WORKER_SECRET=<random-32-bytes>

# Session
SESSION_TTL=1800
MAX_FILE_SIZE=15728640

# URLs
NEXT_PUBLIC_API_URL=https://api.docskan.com
NEXT_PUBLIC_PWA_URL=https://app.docskan.com
```

**Secret 생성:**
```bash
openssl rand -base64 32
```

### 4.3 Cron Jobs 확인

```bash
# Vercel Dashboard → Project → Cron Jobs
# 
# 확인할 Cron:
# - /api/cron/session-cleaner (*/10 * * * *)
# - /api/workers/pdf-convert-worker (* * * * *)
# - /api/workers/ai-enhance-worker (* * * * *)
```

### 4.4 도메인 설정 (선택)

```bash
# Vercel Dashboard → Domains
# - api.docskan.com → Backend
# - app.docskan.com → PWA
```

---

## 5️⃣ PWA 배포

```bash
cd frontend/pwa

# 환경 변수 설정
echo "VITE_API_URL=https://api.docskan.com" > .env.production
echo "VITE_SUPABASE_URL=https://xxx.supabase.co" >> .env.production
echo "VITE_SUPABASE_ANON_KEY=eyJ..." >> .env.production

# 배포
vercel --prod
```

---

## 6️⃣ Widget SDK 배포

### 6.1 빌드

```bash
cd frontend/widget
npm run build

# 출력: dist/docskan-widget.umd.js
#       dist/docskan-widget.esm.js
#       dist/index.d.ts
```

### 6.2 CDN 업로드

**Option 1: Vercel Static**
```bash
# frontend/widget/dist를 Vercel에 배포
cd frontend/widget
vercel --prod

# https://widget.docskan.com/docskan-widget.umd.js
```

**Option 2: NPM CDN (unpkg, jsDelivr)**
```bash
# NPM 배포 후 자동으로 CDN 사용 가능
npm publish

# 사용:
# https://unpkg.com/@docskan/widget@latest/dist/docskan-widget.umd.js
```

### 6.3 NPM 배포

```bash
# NPM 로그인
npm login

# 배포
cd frontend/widget
npm publish --access public

# 버전 업데이트 시:
npm version patch  # 1.0.0 → 1.0.1
npm publish
```

---

## 7️⃣ 배포 후 검증

### API 테스트

```bash
# Health check
curl https://api.docskan.com/api/session/create -X POST

# Cron 확인
curl https://api.docskan.com/api/cron/session-cleaner \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

### Widget 테스트

```html
<!-- 프로덕션 Widget 테스트 -->
<div id="scanner" data-docskan data-api-url="https://api.docskan.com" ...></div>
<script src="https://cdn.docskan.com/widget.min.js"></script>
```

### E2E 테스트

1. Desktop: Widget 초기화 → QR 생성
2. Mobile: PWA 접속 → QR 스캔 → 촬영
3. Processing: PDF 변환
4. Desktop: 파일 수신 확인

---

## 🔧 문제 해결

### CORS 에러

**증상:**
```
Access to fetch at 'https://api.docskan.com' blocked by CORS
```

**해결:**
- Backend API의 CORS 헤더 확인
- `Access-Control-Allow-Origin: *` 설정 확인

### Paddle Webhook 실패

**증상:**
```
Invalid signature
```

**해결:**
1. `PADDLE_PUBLIC_KEY` 환경 변수 확인
2. Paddle Dashboard에서 Public Key 재확인
3. Webhook URL이 HTTPS인지 확인

### Cron이 실행되지 않음

**증상:**
- Worker가 Job을 처리하지 않음
- Session이 만료되지 않음

**해결:**
1. Vercel Dashboard → Cron Jobs 탭 확인
2. Vercel Pro 플랜 필요 (Free는 Cron 제한적)
3. 로그 확인: `vercel logs`

### Session 제한 오류

**증상:**
```
Daily session limit exceeded
```

**해결:**
1. 사용자의 플랜 확인
2. `plans` 테이블에서 `session_limit_daily` 값 확인
3. 필요 시 플랜 업그레이드

---

## 📊 모니터링

### Vercel Dashboard

- **Deployments** - 배포 상태
- **Logs** - API 로그 및 에러
- **Analytics** - 트래픽 및 성능
- **Cron Jobs** - Cron 실행 상태

### Supabase Dashboard

```sql
-- 활성 사용자
SELECT COUNT(DISTINCT user_id) FROM sessions 
WHERE created_at > NOW() - INTERVAL '24 hours';

-- 플랜별 사용자 분포
SELECT p.name, COUNT(*) FROM users u
JOIN plans p ON u.plan_id = p.id
GROUP BY p.name;

-- Job 성공률
SELECT 
  status,
  COUNT(*) as count,
  ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) as percentage
FROM jobs
GROUP BY status;

-- 이벤트 통계
SELECT event_category, event_type, COUNT(*)
FROM events
WHERE created_at > NOW() - INTERVAL '24 hours'
GROUP BY event_category, event_type
ORDER BY COUNT(*) DESC;
```

---

## 🎯 성능 최적화

### CDN 캐싱

```json
// vercel.json
{
  "headers": [
    {
      "source": "/widget/:path*",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    }
  ]
}
```

### Database Indexing

```sql
-- 자주 사용되는 쿼리에 대한 인덱스 확인
-- Phase 2-4 스키마에 이미 포함되어 있음
```

### Worker 최적화

```typescript
// 병렬 처리가 필요한 경우
// vercel.json에서 multiple workers 설정
{
  "crons": [
    { "path": "/api/workers/pdf-convert-worker", "schedule": "* * * * *" },
    { "path": "/api/workers/pdf-convert-worker", "schedule": "* * * * *" },  // 2개 실행
    { "path": "/api/workers/ai-enhance-worker", "schedule": "* * * * *" }
  ]
}
```

---

## 🔒 보안 체크리스트

- [ ] 모든 환경 변수가 Vercel Secrets로 설정됨
- [ ] Paddle Webhook 서명 검증 활성화
- [ ] Supabase RLS 정책 활성화
- [ ] CORS 설정 검토
- [ ] API Rate Limiting 설정 (Vercel Pro 권장)
- [ ] SSL/TLS 인증서 확인 (Vercel 자동 제공)
- [ ] Secret Keys 로테이션 계획

---

## 📈 출시 후 모니터링 항목

### 주요 메트릭

| 메트릭 | 목표 | 측정 방법 |
|--------|------|----------|
| API 응답 시간 | < 200ms | Vercel Analytics |
| Worker 처리 시간 | < 30초 | jobs 테이블 |
| Session 성공률 | > 95% | sessions 테이블 |
| Job 성공률 | > 98% | jobs 테이블 |
| Realtime 지연 | < 1초 | 수동 테스트 |

### 알림 설정

```bash
# Vercel Dashboard → Integrations
# - Slack 알림 설정
# - Email 알림 설정

# Supabase Dashboard → Database Webhooks
# - 실패한 Job 발생 시 알림
# - 에러 이벤트 발생 시 알림
```

---

## 🚀 출시 절차

### 1단계: Staging 환경 테스트

```bash
# Staging branch 배포
git checkout staging
vercel

# 테스트 진행:
# - E2E 워크플로우
# - Widget 통합
# - Paddle 결제 (Sandbox)
# - Analytics 확인
```

### 2단계: Production 배포

```bash
# Production branch
git checkout main
vercel --prod

# 환경 변수 확인
vercel env ls
```

### 3단계: DNS 설정

```bash
# 도메인 DNS 설정
# A Record:
# - api.docskan.com → Vercel IP
# - app.docskan.com → Vercel IP
# - cdn.docskan.com → Vercel IP (Widget)

# Vercel Dashboard에서 도메인 연결 확인
```

### 4단계: Monitoring 활성화

```bash
# Sentry 설정 (선택)
npm install @sentry/node

# Vercel Analytics 확인
# Dashboard → Analytics
```

---

## 📦 배포 후 확인사항

### API Endpoints

```bash
# Session create
curl -X POST https://api.docskan.com/api/session/create

# Paddle webhook
curl -X POST https://api.docskan.com/api/billing/paddle-webhook \
  -H "Paddle-Signature: ..." \
  -d '{...}'

# Worker health
curl https://api.docskan.com/api/workers/pdf-convert-worker \
  -H "Authorization: Bearer WORKER_SECRET"
```

### Widget CDN

```bash
# Widget 로드 테스트
curl -I https://cdn.docskan.com/widget.min.js

# Cache 헤더 확인
# Cache-Control: public, max-age=31536000, immutable
```

### PWA

```bash
# PWA 접속
open https://app.docskan.com

# Service Worker 확인
# DevTools → Application → Service Workers
```

---

## 🔄 업데이트 절차

### Backend 업데이트

```bash
git pull origin main
cd backend
vercel --prod
```

### Widget 업데이트

```bash
cd frontend/widget

# 버전 업데이트
npm version patch  # 또는 minor, major

# 빌드
npm run build

# NPM 배포
npm publish

# CDN에 재배포
vercel --prod
```

### Database Migration

```sql
-- Supabase SQL Editor에서 실행
-- 새 스키마 변경사항 적용
```

---

## 🆘 긴급 상황 대응

### API 다운

```bash
# Vercel 로그 확인
vercel logs --follow

# Rollback
vercel rollback
```

### Database 과부하

```sql
-- Long running queries 확인
SELECT * FROM pg_stat_activity WHERE state = 'active';

-- 필요시 쿼리 종료
SELECT pg_terminate_backend(pid);
```

### S3 비용 급증

```bash
# 오래된 파일 수동 삭제
aws s3 rm s3://docskan-temp/temp/ --recursive

# Lifecycle 규칙 재확인
aws s3api get-bucket-lifecycle-configuration --bucket docskan-temp
```

---

## ✅ 배포 완료 체크리스트

- [ ] Supabase 프로젝트 생성 및 스키마 실행
- [ ] Supabase Auth 활성화
- [ ] AWS S3 버킷 생성 및 CORS 설정
- [ ] S3 Lifecycle Rule 설정
- [ ] Paddle 계정 및 제품 생성
- [ ] Paddle Webhook 설정
- [ ] Vercel Backend 배포
- [ ] Vercel 환경 변수 설정
- [ ] Vercel Cron Jobs 확인
- [ ] PWA 배포
- [ ] Widget CDN 배포
- [ ] NPM 패키지 배포
- [ ] 도메인 DNS 설정
- [ ] SSL 인증서 확인
- [ ] E2E 테스트 통과
- [ ] 모니터링 설정
- [ ] 백업 계획 수립

---

**배포 준비 완료!** 🎉

이 가이드를 따라 배포하면 Docskan를 프로덕션 환경에서 실행할 수 있습니다.

문의: support@docskan.com

