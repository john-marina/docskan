# 환경 설정 초간단 가이드 (Supabase Only)

**AWS 없이 Supabase만 사용합니다!** ✅

---

## 🎯 필요한 것

1. ✅ Supabase 계정 (무료)
2. ❌ ~~AWS 계정~~ (필요 없음!)
3. ✅ 환경 변수 파일 2개

---

## 1️⃣ Supabase 설정 (5분)

### Step 1: 프로젝트 생성
```
1. https://supabase.com 접속
2. "New Project" 클릭
3. 이름: docskan
4. Database 비밀번호 설정 (기억하기!)
5. Region: Northeast Asia (Seoul)
6. "Create" 클릭 → 2분 대기
```

### Step 2: API Keys 복사
```
Settings → API 메뉴

복사할 값 3개:
✓ URL: https://xxxxxxxxxxxxx.supabase.co
✓ anon public: eyJhbGciOiJIUzI1NiIsInR5cCI6Ikp...
✓ service_role: eyJhbGciOiJIUzI1NiIsInR5cCI6Ikp...
```

### Step 3: Storage Bucket 생성
```
1. Storage 메뉴 클릭
2. "Create a new bucket" 클릭
3. 설정:
   - Name: docskan-uploads
   - Public: OFF
   - File size limit: 15 MB
   - MIME types: image/jpeg, image/png, application/pdf
4. "Save" 클릭
```

### Step 4: Storage Policies 설정
```
Storage → docskan-uploads → Policies → "New Policy"

아래 SQL 복사/붙여넣기 후 "Review" → "Save policy":
```

```sql
CREATE POLICY "Allow uploads to temp folder"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'docskan-uploads' AND 
  (storage.foldername(name))[1] = 'temp'
);

CREATE POLICY "Allow public reads"
ON storage.objects FOR SELECT
USING (bucket_id = 'docskan-uploads');

CREATE POLICY "Allow service updates"
ON storage.objects FOR UPDATE
USING (bucket_id = 'docskan-uploads');

CREATE POLICY "Allow service deletes"
ON storage.objects FOR DELETE
USING (bucket_id = 'docskan-uploads');
```

### Step 5: Database Schema 실행
```
SQL Editor → New Query

파일 순서대로 복사/붙여넣기 후 "Run":
1. supabase-schema.sql
2. supabase-jobs-schema.sql

Phase 2-4 사용 시 추가:
3. backend/supabase-phase2-schema.sql
4. backend/supabase-events-schema.sql
```

---

## 2️⃣ 환경 변수 파일 생성 (1분)

### Backend 환경 변수

```bash
cd backend

# .env 파일 생성 (텍스트 에디터로 만들어도 됨)
cat > .env << 'EOF'
# Supabase (위에서 복사한 값 입력)
SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_KEY=eyJhbGci...

# Worker Secrets (개발용 - 그대로 사용)
CRON_SECRET=dev-secret
WORKER_SECRET=dev-secret

# Session Configuration (그대로 사용)
SESSION_TTL=1800
MAX_FILE_SIZE=15728640

# URLs (그대로 사용)
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_PWA_URL=http://localhost:3001
EOF
```

### PWA 환경 변수

```bash
cd ../frontend/pwa

cat > .env.local << 'EOF'
# API & Supabase (위에서 복사한 값 입력)
VITE_API_URL=http://localhost:3000
VITE_SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
EOF
```

---

## 3️⃣ 실행! (2분)

```bash
cd /Users/johnsmac/Desktop/docsqr.com

# 의존성 설치 (처음 1번만)
npm install
cd backend && npm install
cd ../frontend/widget && npm install
cd ../frontend/pwa && npm install
cd ..

# Backend 실행
cd backend
npm run dev
# ✅ http://localhost:3000

# 새 터미널에서 PWA 실행
cd frontend/pwa
npm run dev
# ✅ http://localhost:3001
```

---

## ✅ 동작 확인

### API 테스트
```bash
curl -X POST http://localhost:3000/api/session/create

# 응답 예상:
# {"sessionId":"xxx","qrData":"http://localhost:3001/scan?sid=xxx",...}
```

### Storage 확인
```
Supabase Dashboard → Storage → docskan-uploads
빈 버킷이 보이면 성공!
```

---

## 🎉 완료!

**이제 필요한 것:**
- ✅ Supabase 계정만!
- ❌ AWS 계정 불필요
- ❌ Paddle 계정 불필요 (Phase 2 사용 시만)
- ❌ OpenAI 계정 불필요 (AI 기능 사용 시만)

**환경 변수:**
- Backend: 3개만! (SUPABASE_URL, ANON_KEY, SERVICE_KEY)
- PWA: 3개만!

**훨씬 간단해졌습니다!** 🚀

---

## 📋 체크리스트

**필수:**
- [ ] Supabase 프로젝트 생성
- [ ] Storage bucket 생성 (docskan-uploads)
- [ ] Storage policies 설정
- [ ] Database 스키마 2개 실행
- [ ] backend/.env 생성 (3개 값)
- [ ] frontend/pwa/.env.local 생성 (3개 값)
- [ ] npm install

**선택 (나중에):**
- [ ] Paddle 설정 (Phase 2)
- [ ] OpenAI 설정 (AI 기능)

이제 바로 시작할 수 있습니다! 🎊

