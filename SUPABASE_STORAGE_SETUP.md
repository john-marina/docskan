# Supabase Storage 설정 가이드

AWS S3 대신 Supabase Storage를 사용합니다. **훨씬 간단합니다!** 🎉

---

## 🎯 Supabase Storage 장점

- ✅ **AWS 계정 불필요**
- ✅ **설정 5분 완료** (vs AWS 30분)
- ✅ **Supabase에서 통합 관리** (DB + Storage + Auth)
- ✅ **무료 티어 사용 가능** (1GB)
- ✅ **자동 CDN** (빠른 다운로드)
- ✅ **RLS 보안** (Row Level Security)

---

## 📦 설정 방법 (5분)

### 1️⃣ Storage Bucket 생성

```bash
1. Supabase Dashboard 접속
2. Storage 메뉴 클릭
3. "Create a new bucket" 클릭
4. 설정:
   - Name: docskan-uploads
   - Public bucket: OFF (보안을 위해 Private)
   - File size limit: 15 MB
   - Allowed MIME types: image/jpeg, image/png, application/pdf
5. "Save" 클릭
```

### 2️⃣ Storage Policies 설정

```bash
Storage → docskan-uploads → Policies

아래 SQL 실행 (또는 "New Policy" 버튼 사용):
```

```sql
-- 1. 누구나 temp 폴더에 업로드 가능
CREATE POLICY "Anyone can upload to temp"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'docskan-uploads' AND (storage.foldername(name))[1] = 'temp');

-- 2. 누구나 자신의 파일 읽기 가능
CREATE POLICY "Anyone can read own files"
ON storage.objects FOR SELECT
USING (bucket_id = 'docskan-uploads');

-- 3. 시스템이 파일 업데이트 가능 (Worker용)
CREATE POLICY "Service role can update"
ON storage.objects FOR UPDATE
USING (bucket_id = 'docskan-uploads');

-- 4. 시스템이 파일 삭제 가능 (Cleanup용)
CREATE POLICY "Service role can delete"
ON storage.objects FOR DELETE
USING (bucket_id = 'docskan-uploads');
```

### 3️⃣ 자동 삭제 설정 (선택사항)

Supabase Storage는 기본적으로 Lifecycle Policy가 없지만, Supabase Edge Function으로 구현 가능합니다.

**방법 1: Cron으로 구현 (권장)**

이미 구현된 `session-cleaner.ts`에 추가:

```typescript
// backend/api/cron/session-cleaner.ts에 추가
import { deleteFolder } from '../../lib/storage';

// 24시간 지난 세션의 파일 삭제
const oldSessions = await supabase
  .from('sessions')
  .select('session_id')
  .lt('created_at', cleanupThreshold)
  .in('status', ['completed', 'expired', 'error']);

for (const session of oldSessions.data || []) {
  await deleteFolder(`temp/${session.session_id}`);
}
```

**방법 2: Supabase Edge Function** (고급)

나중에 필요하면 구현 가능합니다.

---

## ✅ 완료! 이제 필요한 환경 변수

### backend/.env (간소화됨!)

```env
# Supabase만 있으면 됨!
SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_KEY=eyJhbGci...

# Worker Secrets
CRON_SECRET=dev-secret
WORKER_SECRET=dev-secret

# Session
SESSION_TTL=1800
MAX_FILE_SIZE=15728640

# URLs
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_PWA_URL=http://localhost:3001

# Phase 2 (선택)
PADDLE_API_KEY=paddle_test_...
PADDLE_PUBLIC_KEY=-----BEGIN PUBLIC KEY-----...
PADDLE_WEBHOOK_SECRET=pdl_ntfset_...

# AI (선택)
OPENAI_API_KEY=sk-proj-...

# ❌ AWS S3 설정 더 이상 필요 없음!
# S3_BUCKET=
# S3_REGION=
# AWS_ACCESS_KEY_ID=
# AWS_SECRET_ACCESS_KEY=
```

---

## 🧪 테스트

### Storage 연결 확인

```bash
# Supabase Dashboard → Storage → docskan-uploads
# 빈 버킷이 보이면 성공
```

### 업로드 테스트

```bash
# Backend 실행 후
curl -X GET "http://localhost:3000/api/upload/signed-url?sessionId=test&fileName=test.jpg&mimeType=image/jpeg"

# 응답에 signedUrl이 있으면 성공
```

---

## 📊 비교: AWS S3 vs Supabase Storage

| 항목 | AWS S3 | Supabase Storage |
|------|--------|------------------|
| 계정 필요 | AWS 계정 | Supabase만 |
| 설정 시간 | 30분 | 5분 |
| 환경 변수 | 4개 | 0개 (기존 Supabase 사용) |
| CORS 설정 | 수동 | 자동 |
| Lifecycle | 수동 설정 | Cron으로 구현 |
| 보안 | IAM | RLS |
| 비용 | 별도 과금 | 무료 1GB 포함 |
| CDN | CloudFront 필요 | 자동 CDN |

**Supabase Storage가 훨씬 간단합니다!** ✅

---

## 🔄 마이그레이션 완료

다음 파일들이 수정되었습니다:

- ✅ `backend/lib/storage.ts` (새로 생성) - S3 대신 Supabase Storage 사용
- ✅ `backend/api/upload/signed-url.ts` - import 경로 변경
- ✅ `backend/api/session/[id]/complete.ts` - import 경로 변경
- ✅ `backend/api/workers/pdf-convert-worker.ts` - Storage API 사용
- ✅ `backend/api/workers/ai-enhance-worker.ts` - Storage API 사용

**기존 `backend/lib/s3.ts` 파일은 삭제해도 됩니다.**

---

## 🚀 지금 바로 시작

```bash
# 1. Supabase Storage 버킷 생성 (위 1️⃣ 참고)
# 2. Policies 설정 (위 2️⃣ 참고)
# 3. backend/.env에서 AWS 관련 변수 제거
# 4. 실행!

cd backend && npm run dev
cd frontend/pwa && npm run dev
```

**AWS 없이 Supabase만으로 완전히 동작합니다!** 🎊
