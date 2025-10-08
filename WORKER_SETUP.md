# Worker 및 Cron Job 설정 가이드

Docskan의 비동기 처리 시스템 설정 가이드입니다.

## 📋 개요

### 구성 요소

1. **Session Cleaner** - 만료된 세션 자동 정리 (10분마다 실행)
2. **PDF Convert Worker** - Free 사용자 PDF 변환 (1분마다 실행)
3. **AI Enhance Worker** - Paid 사용자 AI 보정 + PDF 변환 (1분마다 실행)

## 🗄️ Database 설정

### 1. Jobs 테이블 생성

Supabase SQL Editor에서 실행:

```bash
# backend/supabase-jobs-schema.sql 파일 실행
```

또는 수동 실행:

```sql
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type VARCHAR(50) NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  payload JSONB NOT NULL,
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  priority INTEGER DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT valid_job_type CHECK (type IN ('pdf-convert', 'ai-enhance', 'notification')),
  CONSTRAINT valid_job_status CHECK (status IN ('pending', 'processing', 'completed', 'failed'))
);
```

### 2. Supabase Cron (선택사항)

Supabase Dashboard에서 설정 가능:

```sql
-- Session cleanup (매 10분)
SELECT cron.schedule(
  'expire-sessions',
  '*/10 * * * *',
  'SELECT expire_old_sessions();'
);

-- Job cleanup (매일 자정)
SELECT cron.schedule(
  'cleanup-jobs',
  '0 0 * * *',
  'SELECT cleanup_old_jobs();'
);
```

## ⚙️ Vercel 설정

### 1. Cron Jobs 설정

`backend/vercel.json`에 이미 설정되어 있음:

```json
{
  "crons": [
    {
      "path": "/api/cron/session-cleaner",
      "schedule": "*/10 * * * *"
    },
    {
      "path": "/api/workers/pdf-convert-worker",
      "schedule": "* * * * *"
    },
    {
      "path": "/api/workers/ai-enhance-worker",
      "schedule": "* * * * *"
    }
  ]
}
```

**Cron Schedule 설명:**
- `*/10 * * * *` = 10분마다 실행
- `* * * * *` = 매분 실행

### 2. 환경 변수 추가

Vercel Dashboard → Settings → Environment Variables:

```env
CRON_SECRET=your_random_secret_key_here
WORKER_SECRET=your_random_secret_key_here
```

**시크릿 생성:**
```bash
# macOS/Linux
openssl rand -base64 32

# 또는 Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 3. 배포

```bash
cd backend
vercel --prod
```

배포 후 Vercel Dashboard에서 Cron 상태 확인:
- Settings → Cron Jobs

## 🧪 테스트

### 1. Session Cleaner 테스트

```bash
# 직접 호출 (로컬)
curl -X GET http://localhost:3000/api/cron/session-cleaner \
  -H "Authorization: Bearer dev-secret"

# 프로덕션
curl -X GET https://api.docskan.com/api/cron/session-cleaner \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

**예상 응답:**
```json
{
  "success": true,
  "message": "Session cleanup completed",
  "results": {
    "expiredSessions": 3,
    "deletedSessions": 12,
    "errors": []
  },
  "timestamp": "2025-10-08T12:00:00Z"
}
```

### 2. Worker 테스트

```bash
# PDF Convert Worker
curl -X GET http://localhost:3000/api/workers/pdf-convert-worker \
  -H "Authorization: Bearer dev-secret"

# AI Enhance Worker
curl -X GET http://localhost:3000/api/workers/ai-enhance-worker \
  -H "Authorization: Bearer dev-secret"
```

**예상 응답 (Job 있을 때):**
```json
{
  "success": true,
  "message": "PDF conversion completed",
  "jobId": "uuid",
  "sessionId": "session-id",
  "fileUrl": "https://s3.../file.pdf"
}
```

**예상 응답 (Job 없을 때):**
```json
{
  "success": true,
  "message": "No pending jobs"
}
```

### 3. Queue 시스템 테스트

**Job 생성 테스트:**
```typescript
// 테스트 스크립트
import { enqueueJob } from './lib/queue';

const jobId = await enqueueJob('pdf-convert', {
  sessionId: 'test-session',
  fileKey: 'temp/test-session/test.jpg',
  processingType: 'free'
});

console.log('Job enqueued:', jobId);
```

**Job 조회:**
```sql
-- Supabase SQL Editor
SELECT * FROM jobs WHERE status = 'pending';
SELECT * FROM jobs WHERE status = 'processing';
SELECT * FROM jobs WHERE status = 'completed' ORDER BY completed_at DESC LIMIT 10;
```

## 📊 모니터링

### 1. Vercel Logs

```bash
vercel logs --follow
```

또는 Vercel Dashboard → Logs

### 2. Supabase 모니터링

```sql
-- 활성 세션 수
SELECT status, COUNT(*) FROM sessions GROUP BY status;

-- 최근 Job 상태
SELECT 
  type, 
  status, 
  COUNT(*) as count,
  AVG(EXTRACT(EPOCH FROM (completed_at - created_at))) as avg_duration_seconds
FROM jobs 
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY type, status;

-- 실패한 Job 조회
SELECT * FROM jobs 
WHERE status = 'failed' 
ORDER BY completed_at DESC 
LIMIT 20;
```

### 3. 성능 메트릭

주요 지표:
- **Session 만료율**: expired / total sessions
- **Job 성공률**: completed / (completed + failed)
- **평균 처리 시간**: avg(completed_at - created_at)
- **Queue 대기 시간**: avg(started_at - created_at)

## 🔧 문제 해결

### Session이 만료되지 않음

**원인**: Cron이 실행되지 않음

**해결책:**
1. Vercel Cron 활성화 확인
2. `CRON_SECRET` 환경 변수 확인
3. 로그 확인: `vercel logs`

### Worker가 Job을 처리하지 않음

**원인**: Worker가 실행되지 않거나 에러 발생

**해결책:**
1. Worker Cron 활성화 확인
2. `WORKER_SECRET` 환경 변수 확인
3. S3 접근 권한 확인
4. 로그에서 에러 메시지 확인

### Job이 계속 실패함

**원인**: S3 접근 오류, 이미지 처리 오류 등

**해결책:**
```sql
-- 실패한 Job 확인
SELECT * FROM jobs WHERE status = 'failed' ORDER BY completed_at DESC LIMIT 10;

-- Job 재시도
UPDATE jobs SET status = 'pending', attempts = 0 WHERE id = 'job-uuid';
```

### Queue가 쌓임 (백로그)

**원인**: Worker 처리 속도 < Job 생성 속도

**해결책:**
1. Worker 실행 빈도 증가 (`* * * * *` → 더 자주)
2. 여러 Worker 인스턴스 실행 (Vercel Pro 필요)
3. 병렬 처리 추가

## 🚀 고급 설정

### 1. 우선순위 기반 처리

```typescript
// 높은 우선순위로 Job 생성
await enqueueJob('ai-enhance', payload, {
  priority: 10  // 높을수록 먼저 처리
});
```

### 2. 재시도 설정

```typescript
// 최대 재시도 횟수 설정
await enqueueJob('pdf-convert', payload, {
  maxAttempts: 5
});
```

### 3. Worker 병렬 실행

여러 Worker를 동시에 실행하려면:

```typescript
// worker-runner.ts
async function runWorkers() {
  const promises = [
    fetch('/api/workers/pdf-convert-worker'),
    fetch('/api/workers/pdf-convert-worker'),
    fetch('/api/workers/ai-enhance-worker')
  ];
  await Promise.all(promises);
}
```

### 4. Redis/BullMQ로 업그레이드

더 높은 성능이 필요하면:

```typescript
// lib/queue-redis.ts
import Queue from 'bull';

const pdfQueue = new Queue('pdf-convert', {
  redis: process.env.REDIS_URL
});

export async function enqueueJob(type, payload) {
  return await pdfQueue.add(payload, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 }
  });
}
```

## 📚 참고 자료

- [Vercel Cron Jobs](https://vercel.com/docs/cron-jobs)
- [Supabase Cron](https://supabase.com/docs/guides/database/extensions/pg_cron)
- [Bull Queue](https://github.com/OptimalBits/bull)

---

문의사항이나 이슈가 있으시면 GitHub Issues에 등록해주세요.

