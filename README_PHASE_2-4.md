# Docskan Phase 2-4 Implementation Guide

**버전**: v2.0.0  
**상태**: 구현 완료  
**최종 업데이트**: 2025-10-08

---

## 📋 구현 완료 사항

### ✅ Phase 2: User Authentication & Billing

**데이터베이스 스키마:**
- ✅ `users` 테이블 - Supabase Auth 연동
- ✅ `plans` 테이블 - Free/Pro/Business 플랜
- ✅ `billing` 테이블 - Paddle 결제 정보
- ✅ `sessions` 테이블에 `user_id` 추가

**인증 시스템:**
- ✅ `backend/lib/auth.ts` - 사용자 인증 함수
- ✅ `backend/lib/limits.ts` - 플랜 기반 세션 제한

**결제 연동:**
- ✅ `backend/api/billing/paddle-webhook.ts` - Paddle Webhook Handler

**API 수정:**
- ✅ `backend/api/session/create.ts` - 세션 제한 체크 추가
- ✅ `backend/api/session/[id]/complete.ts` - AI 권한 체크 추가

### ✅ Phase 3: Widget SDK Embedding

**SDK 리팩토링:**
- ✅ `frontend/widget/src/config.ts` - 설정 관리
- ✅ `frontend/widget/src/index.ts` - UMD 패턴 구현
- ✅ Auto-initialization 기능

**사용 예시:**
- ✅ `examples/basic.html` - 데이터 속성 방식
- ✅ `examples/programmatic.html` - JavaScript 초기화
- ✅ `examples/with-auth.html` - 인증 사용자 예시

### ✅ Phase 4: Analytics & Audit Trail

**이벤트 추적:**
- ✅ `backend/supabase-events-schema.sql` - events 테이블
- ✅ `backend/lib/analytics.ts` - 이벤트 추적 함수
- ✅ Dashboard 메트릭 함수

**이벤트 타입:**
- Session: created, expired
- Upload: started, completed, failed
- Processing: pdf_converted, ai_enhanced
- Auth: user_registered, user_login
- Billing: plan_upgraded, billing_succeeded
- Error: error_occurred
- Limits: session_limit_exceeded

---

## 🗄️ 데이터베이스 설정

### 1. Phase 2 Schema 실행

```sql
-- Supabase SQL Editor에서 실행
-- File: backend/supabase-phase2-schema.sql
```

**생성되는 테이블:**
- `users` - 사용자 프로필
- `plans` - 구독 플랜 (Free, Pro, Business)
- `billing` - Paddle 결제 정보
- `sessions.user_id` - 세션에 사용자 연결

### 2. Events Schema 실행

```sql
-- File: backend/supabase-events-schema.sql
```

**생성되는 것들:**
- `events` 테이블
- `get_dashboard_metrics()` 함수
- `get_event_counts_by_type()` 함수
- `get_user_activity()` 함수
- `cleanup_old_events()` 함수

---

## ⚙️ 환경 변수 추가

```env
# Phase 2: Authentication & Billing
PADDLE_API_KEY=your_paddle_api_key_here
PADDLE_PUBLIC_KEY=your_paddle_public_key_here
PADDLE_WEBHOOK_SECRET=your_webhook_secret_here

# Phase 4: Analytics (optional)
ADMIN_EMAIL=admin@docskan.com
ADMIN_PASSWORD=secure_admin_password
```

**전체 환경 변수 목록:**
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

# Workers & Cron
CRON_SECRET=random_secret_here
WORKER_SECRET=random_secret_here

# OpenAI (optional)
OPENAI_API_KEY=sk-...

# Session
SESSION_TTL=1800
MAX_FILE_SIZE=15728640

# URLs
NEXT_PUBLIC_API_URL=https://api.docskan.com
NEXT_PUBLIC_PWA_URL=https://app.docskan.com
```

---

## 🚀 사용 방법

### Phase 2: 인증된 사용자로 세션 생성

```typescript
// Frontend에서 Supabase Auth 사용
const { data: { session } } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password'
});

// 인증 토큰과 함께 세션 생성
const response = await fetch('/api/session/create', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${session.access_token}`
  },
  body: JSON.stringify({})
});

// 사용자의 플랜에 따라 세션 제한이 적용됨
// Free: 10개/일, Pro: 100개/일, Business: 무제한
```

### Phase 3: Widget 사용

**방법 1: 데이터 속성**
```html
<div 
  id="scanner" 
  data-docskan
  data-theme="light"
  data-api-url="https://api.docskan.com"
  data-supabase-url="https://xxx.supabase.co"
  data-supabase-anon-key="eyJ..."
  data-user-token="user_jwt_token"
  data-enable-ai="true"
></div>

<script src="https://cdn.docskan.com/widget.min.js"></script>
```

**방법 2: JavaScript**
```javascript
const widget = Docskan.init({
  containerId: 'scanner',
  apiUrl: 'https://api.docskan.com',
  supabaseUrl: 'https://xxx.supabase.co',
  supabaseAnonKey: 'eyJ...',
  userToken: session.access_token,  // 인증 토큰
  enableAI: true,  // Pro+ 플랜만
  theme: 'dark',
  language: 'ko',
  onUploadComplete: (fileUrl) => {
    console.log('Uploaded:', fileUrl);
  }
});
```

### Phase 4: Analytics 조회

```typescript
// Dashboard 메트릭 조회
const { data } = await supabase.rpc('get_dashboard_metrics');

console.log(data);
// {
//   activeUsers: 152,
//   sessionsToday: 428,
//   avgProcessingTime: 12.5,
//   successRate: 98.2,
//   sessionsOverTime: [...],
//   recentEvents: [...],
//   ...
// }

// 특정 사용자 활동 조회
const { data: activity } = await supabase.rpc('get_user_activity', {
  p_user_id: userId,
  p_limit: 50
});
```

---

## 🧪 테스트 시나리오

### Phase 2 테스트

1. **무료 사용자 세션 제한**
   ```bash
   # 11번째 세션 생성 시도 → 429 에러 예상
   curl -X POST http://localhost:3000/api/session/create \
     -H "Authorization: Bearer FREE_USER_TOKEN"
   ```

2. **AI 기능 권한 체크**
   ```bash
   # Free 사용자가 paid 옵션 사용 시도 → 403 에러
   curl -X POST http://localhost:3000/api/session/SESSION_ID/complete \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer FREE_USER_TOKEN" \
     -d '{"fileKey": "...", "processingType": "paid"}'
   ```

3. **Paddle Webhook**
   ```bash
   # Paddle Webhook 시뮬레이션
   curl -X POST http://localhost:3000/api/billing/paddle-webhook \
     -H "Content-Type: application/json" \
     -H "Paddle-Signature: ts=xxx;h1=xxx" \
     -d '{"event_type": "subscription_created", ...}'
   ```

### Phase 3 테스트

1. **Widget 자동 초기화**
   - `examples/basic.html` 열기
   - 페이지 로드 시 자동으로 위젯 초기화 확인

2. **프로그래밍 방식**
   - `examples/programmatic.html` 열기
   - JavaScript로 위젯 제어 확인

3. **인증 연동**
   - `examples/with-auth.html` 열기
   - 로그인 후 인증 토큰 전달 확인

### Phase 4 테스트

1. **이벤트 기록**
   ```sql
   -- 최근 이벤트 조회
   SELECT * FROM events ORDER BY created_at DESC LIMIT 10;
   ```

2. **Dashboard 메트릭**
   ```sql
   SELECT get_dashboard_metrics();
   ```

3. **사용자 활동**
   ```sql
   SELECT * FROM get_user_activity('USER_UUID');
   ```

---

## 📦 배포 체크리스트

### Phase 2
- [ ] Supabase에 Phase 2 스키마 실행
- [ ] Supabase Auth 활성화 (Email Magic Link)
- [ ] Paddle 계정 생성
- [ ] Paddle API 키 환경 변수 설정
- [ ] Paddle Webhook URL 등록: `https://api.docskan.com/api/billing/paddle-webhook`
- [ ] 기본 플랜 데이터 확인 (Free, Pro, Business)

### Phase 3
- [ ] Widget 빌드: `cd frontend/widget && npm run build`
- [ ] Widget 번들 크기 확인 (< 50KB gzipped)
- [ ] CDN에 업로드 (Vercel Static 또는 별도 CDN)
- [ ] NPM 패키지 배포: `npm publish --access public`
- [ ] 예시 HTML 테스트

### Phase 4
- [ ] Events 스키마 실행
- [ ] 모든 API에 Analytics 추가
- [ ] Dashboard 메트릭 함수 테스트
- [ ] Cleanup cron 설정 (선택사항)

---

## 🎯 주요 변경 사항 요약

### API Changes

**세션 생성 (`POST /api/session/create`)**
- 🆕 Authorization 헤더 지원
- 🆕 인증된 사용자의 세션 제한 체크
- 🆕 429 에러: 일일 세션 제한 초과

**업로드 완료 (`POST /api/session/:id/complete`)**
- 🆕 AI 보정 권한 체크
- 🆕 403 에러: AI 기능 권한 없음 (플랜 업그레이드 필요)

### Widget SDK Changes

**새로운 옵션:**
- `userToken` - 사용자 인증 토큰
- `enableAI` - AI 기능 활성화 (플랜 기반)

**새로운 메서드:**
- `Docskan.init()` - 프로그래밍 방식 초기화
- `Docskan.autoInit()` - 자동 초기화

### Database Schema

**새 테이블:**
- `users` (4개 컬럼)
- `plans` (9개 컬럼)
- `billing` (9개 컬럼)
- `events` (8개 컬럼)

**수정된 테이블:**
- `sessions` → `user_id` 컬럼 추가

---

## 📚 다음 단계 (Phase 5)

Phase 2-4가 완료되면 다음 기능들을 고려할 수 있습니다:

- **Team Workspace** - 팀 단위 협업
- **Shared Uploads** - 업로드 공유 기능
- **Webhook Automation** - 외부 시스템 연동
- **API Access** - RESTful API 제공
- **Admin Dashboard UI** - 관리자 대시보드

---

**구현 완료!** 🎉

Phase 2-4의 모든 핵심 기능이 구현되었습니다.  
이제 데이터베이스 스키마를 실행하고 환경 변수를 설정한 후 테스트를 진행하세요.

문의사항은 GitHub Issues에 등록해주세요.

