# Docskan 빠른 시작 가이드

## 🚀 5분 안에 로컬 실행하기

### 1️⃣ 환경 변수 파일 생성 (2분)

```bash
# Backend 환경 변수
cd backend
cp .env.example .env
# .env 파일 열어서 실제 값 입력

# PWA 환경 변수
cd ../frontend/pwa
cp .env.example .env.local
# .env.local 파일 열어서 실제 값 입력
```

### 2️⃣ 필수 값만 입력 (최소 설정)

**backend/.env**
```env
# 1. Supabase (필수)
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_KEY=eyJ...

# 2. AWS S3 (필수)
S3_BUCKET=docskan-temp
S3_REGION=ap-northeast-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...

# 3. Worker Secrets (필수 - 임시로 아무 문자열)
CRON_SECRET=dev-secret-12345
WORKER_SECRET=dev-secret-67890

# 4. URLs (개발용 - 그대로 사용)
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_PWA_URL=http://localhost:3001

# 5. 선택 사항 (나중에 추가 가능)
# PADDLE_API_KEY=
# OPENAI_API_KEY=
```

**frontend/pwa/.env.local**
```env
VITE_API_URL=http://localhost:3000
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

### 3️⃣ 의존성 설치 (1분)

```bash
cd /Users/johnsmac/Desktop/docsqr.com

# 전체 설치
npm install
cd backend && npm install
cd ../frontend/widget && npm install
cd ../frontend/pwa && npm install
```

### 4️⃣ Supabase 스키마 실행 (1분)

```bash
Supabase Dashboard → SQL Editor

순서대로 복사/붙여넣기 후 Run:
1. supabase-schema.sql
2. supabase-jobs-schema.sql
```

**Phase 2-4 기능 사용 시 추가:**
```bash
3. backend/supabase-phase2-schema.sql
4. backend/supabase-events-schema.sql
```

### 5️⃣ 실행! (1분)

```bash
# Terminal 1
cd backend
npm run dev
# ✓ Backend running on http://localhost:3000

# Terminal 2
cd frontend/pwa
npm run dev
# ✓ PWA running on http://localhost:3001

# Terminal 3
cd frontend/widget
npm run build
# ✓ Widget built to dist/

# Widget 테스트
open frontend/widget/demo.html
```

---

## ✅ 동작 확인

### Backend API 테스트
```bash
curl -X POST http://localhost:3000/api/session/create
```

**성공 응답:**
```json
{
  "sessionId": "xxxx",
  "qrData": "http://localhost:3001/scan?sid=xxxx",
  "expiresAt": "2025-10-08T..."
}
```

### Widget 테스트
1. `frontend/widget/demo.html` 열기
2. "문서 스캔" 버튼 클릭
3. QR 코드 표시 확인

### PWA 테스트
1. `http://localhost:3001` 열기
2. 홈 화면 확인
3. "QR 코드 스캔" 또는 "바로 촬영하기" 버튼 확인

---

## 🔧 문제 해결

### "SUPABASE_URL is undefined"
```bash
# .env 파일 확인
cat backend/.env

# 파일이 없으면
cd backend
cp .env.example .env
# 값 입력 후 다시 실행
```

### "Failed to create session"
```bash
# Supabase 스키마 실행했는지 확인
# Supabase Dashboard → Table Editor
# sessions 테이블이 있어야 함
```

### "Cannot find module"
```bash
# 의존성 재설치
rm -rf node_modules package-lock.json
npm install
```

---

## 📋 체크리스트

**실행 전:**
- [ ] Supabase 프로젝트 생성
- [ ] AWS S3 버킷 생성 (docskan-temp)
- [ ] backend/.env 파일 생성 (최소 6개 필수 값)
- [ ] frontend/pwa/.env.local 파일 생성
- [ ] Supabase 스키마 2개 실행 (Phase 1)
- [ ] npm install (전체)

**실행 후 확인:**
- [ ] Backend API 응답 확인
- [ ] Widget QR 생성 확인
- [ ] PWA 페이지 로드 확인

---

## 🎯 Phase 별 필수 설정

### Phase 1 (MVP - 기본 기능)
**필수:**
- Supabase (URL, Keys)
- AWS S3 (Bucket, Access Key)
- Worker Secrets

**선택:**
- OpenAI (AI 기능 사용 시)

### Phase 2 (인증 & 결제)
**추가 필수:**
- Paddle (API Key, Public Key, Webhook Secret)
- Supabase Phase 2 스키마 실행

### Phase 3-4
**추가 작업 없음** (Phase 1-2 설정으로 동작)

---

## 💡 개발 팁

### 환경 변수 검증
```bash
# Backend에서
cd backend
node -e "console.log(require('dotenv').config())"
```

### Secret 생성
```bash
# CRON_SECRET, WORKER_SECRET 생성
openssl rand -base64 32

# 또는
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Supabase 연결 테스트
```bash
# Node.js로 테스트
node -e "
const { createClient } = require('@supabase/supabase-js');
const client = createClient('SUPABASE_URL', 'SUPABASE_ANON_KEY');
client.from('sessions').select('count').then(console.log);
"
```

---

## 🆘 여전히 안 되면?

1. **환경 변수 확인**
   ```bash
   # Backend
   cat backend/.env | grep -v "^#"
   
   # PWA
   cat frontend/pwa/.env.local | grep -v "^#"
   ```

2. **Supabase 테이블 확인**
   ```
   Supabase Dashboard → Table Editor
   sessions, uploads, jobs 테이블 확인
   ```

3. **로그 확인**
   ```bash
   # Backend 로그 보기
   cd backend && npm run dev
   # 에러 메시지 확인
   ```

4. **포트 충돌 확인**
   ```bash
   # 3000, 3001 포트 사용 중인지 확인
   lsof -i :3000
   lsof -i :3001
   
   # 사용 중이면 종료
   kill -9 <PID>
   ```

---

**빠른 시작 가이드 끝!** 

문제가 있으면 자세한 `DEPLOYMENT_GUIDE.md`를 참고하세요.

