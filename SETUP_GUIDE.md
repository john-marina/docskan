# Docskan 설치 및 설정 가이드

이 가이드는 Docskan Phase 1을 처음부터 설정하는 방법을 단계별로 안내합니다.

## 📋 사전 요구사항

- Node.js v18 이상
- npm 또는 yarn
- Supabase 계정
- AWS 계정 (S3 사용)
- OpenAI API 키 (Paid 기능 사용 시)

## 1️⃣ 프로젝트 클론 및 의존성 설치

```bash
# 프로젝트 클론
git clone <repository-url>
cd docskan

# 루트 의존성 설치
npm install

# 각 워크스페이스 의존성 설치
cd backend && npm install && cd ..
cd frontend/widget && npm install && cd ../..
cd frontend/pwa && npm install && cd ../..
```

## 2️⃣ Supabase 설정

### 2.1 프로젝트 생성

1. [Supabase](https://supabase.com)에 로그인
2. "New Project" 클릭
3. 프로젝트 이름 입력 (예: docskan)
4. 데이터베이스 비밀번호 설정
5. 지역 선택 (가장 가까운 지역)
6. "Create new project" 클릭

### 2.2 데이터베이스 스키마 생성

1. Supabase 대시보드에서 "SQL Editor" 메뉴 클릭
2. "New Query" 클릭
3. 프로젝트 루트의 `supabase-schema.sql` 파일 내용 복사
4. SQL Editor에 붙여넣고 "Run" 클릭

### 2.3 API Keys 복사

1. "Settings" → "API" 메뉴로 이동
2. 다음 값들을 복사해둡니다:
   - **URL**: `https://xxxxx.supabase.co`
   - **anon public key**: `eyJhbG...`
   - **service_role key**: `eyJhbG...`

## 3️⃣ AWS S3 설정

### 3.1 S3 버킷 생성

```bash
# AWS CLI로 버킷 생성 (또는 AWS 콘솔 사용)
aws s3 mb s3://docskan-temp --region ap-northeast-1
```

### 3.2 CORS 설정

S3 버킷의 CORS 설정:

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

AWS 콘솔에서:
1. S3 버킷 선택
2. "Permissions" 탭
3. "Cross-origin resource sharing (CORS)" 섹션
4. 위 JSON 붙여넣기

### 3.3 Lifecycle Rule 설정

24시간 후 자동 삭제:

1. S3 버킷 선택
2. "Management" 탭
3. "Create lifecycle rule"
4. 규칙 이름: `temp-files-cleanup`
5. "Expire current versions of objects" 체크
6. Days after object creation: `1`
7. "Create rule"

### 3.4 IAM 사용자 생성

```bash
# IAM 사용자 생성 및 권한 부여
aws iam create-user --user-name docskan-uploader

# S3 접근 정책 연결
aws iam attach-user-policy \
  --user-name docskan-uploader \
  --policy-arn arn:aws:iam::aws:policy/AmazonS3FullAccess

# Access Key 생성
aws iam create-access-key --user-name docskan-uploader
```

출력된 `AccessKeyId`와 `SecretAccessKey`를 복사해둡니다.

## 4️⃣ 환경 변수 설정

### 4.1 Backend 환경 변수

`backend/.env` 파일 생성:

```env
# Supabase
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbG...
SUPABASE_SERVICE_KEY=eyJhbG...

# AWS S3
S3_BUCKET=docskan-temp
S3_REGION=ap-northeast-1
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY

# AI Processing (선택사항)
OPENAI_API_KEY=sk-...

# Session
SESSION_TTL=1800
MAX_FILE_SIZE=15728640

# URLs
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_PWA_URL=http://localhost:3001
```

### 4.2 PWA 환경 변수

`frontend/pwa/.env` 파일 생성:

```env
VITE_API_URL=http://localhost:3000
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbG...
```

## 5️⃣ 개발 서버 실행

### 5.1 Backend 실행

```bash
cd backend
npm run dev
```

Vercel Dev Server가 `http://localhost:3000`에서 실행됩니다.

### 5.2 PWA 실행

새 터미널에서:

```bash
cd frontend/pwa
npm run dev
```

PWA가 `http://localhost:3001`에서 실행됩니다.

### 5.3 Widget 빌드 및 테스트

새 터미널에서:

```bash
cd frontend/widget
npm run build
```

빌드 후 `demo.html`을 브라우저에서 엽니다:

```bash
# macOS
open demo.html

# Linux
xdg-open demo.html

# Windows
start demo.html
```

## 6️⃣ 테스트

### 6.1 E2E 테스트 시나리오

1. **Desktop Widget 테스트**:
   - `demo.html` 열기
   - "문서 스캔" 버튼 클릭
   - QR 코드 확인

2. **Mobile PWA 테스트**:
   - 모바일에서 `http://localhost:3001` 접속
   - 또는 ngrok로 HTTPS 터널 생성:
     ```bash
     npx ngrok http 3001
     ```
   - QR 코드 스캔
   - 문서 촬영
   - Free/Paid 선택
   - 업로드

3. **Desktop에서 결과 확인**:
   - 진행률 표시 확인
   - 완료 후 파일 URL 수신

### 6.2 API 테스트

```bash
# Session 생성
curl -X POST http://localhost:3000/api/session/create \
  -H "Content-Type: application/json" \
  -d '{}'

# Session 조회
curl http://localhost:3000/api/session/{SESSION_ID}

# Presigned URL 요청
curl "http://localhost:3000/api/upload/signed-url?sessionId={SESSION_ID}&fileName=test.jpg&mimeType=image/jpeg"
```

## 7️⃣ 프로덕션 배포

### 7.1 Vercel 배포 (Backend + PWA)

```bash
# Vercel CLI 설치
npm i -g vercel

# Backend 배포
cd backend
vercel --prod

# PWA 배포
cd ../frontend/pwa
vercel --prod
```

### 7.2 Widget CDN 배포

```bash
cd frontend/widget
npm run build

# dist/ 폴더를 unpkg, jsDelivr 등에 배포
# 또는 자체 CDN 업로드
```

### 7.3 환경 변수 설정 (Vercel)

Vercel 대시보드에서:
1. 프로젝트 선택
2. "Settings" → "Environment Variables"
3. 모든 환경 변수 추가

## 8️⃣ 문제 해결

### CORS 오류

```
Access to fetch at '...' has been blocked by CORS policy
```

**해결**: Backend API에 CORS 헤더 확인, S3 CORS 설정 확인

### 카메라 접근 불가

```
카메라 접근 권한이 필요합니다
```

**해결**: HTTPS 환경에서만 작동. 로컬에서는 ngrok 사용

### Session 만료

```
Session expired
```

**해결**: `SESSION_TTL` 값 증가 (기본 30분)

### Upload 실패

```
Upload failed with status 403
```

**해결**: S3 presigned URL 유효 시간 확인, IAM 권한 확인

## 9️⃣ 다음 단계

- [ ] Sentry 에러 트래킹 설정
- [ ] Google Analytics / Vercel Analytics 설정
- [ ] Supabase Cron Job으로 자동 세션 만료 설정
- [ ] OpenAI API 통합 (Paid 기능)
- [ ] 커스텀 도메인 설정
- [ ] SSL 인증서 설정

## 📚 추가 리소스

- [Supabase 문서](https://supabase.com/docs)
- [Vercel 문서](https://vercel.com/docs)
- [AWS S3 Presigned URL](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUpload.html)
- [PWA 가이드](https://web.dev/progressive-web-apps/)

---

문의사항이나 이슈가 있으시면 GitHub Issues에 등록해주세요.

