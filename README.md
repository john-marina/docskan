# Docskan Phase 1

Desktop과 Mobile을 연결하여 문서 스캔-업로드를 즉시 처리하는 혁신적인 브릿지 솔루션입니다.

## 🎯 프로젝트 개요

**Docskan**는 데스크탑 환경에서 문서를 스캔해야 하는 사용자를 위해, **모바일을 통해 문서를 촬영 → PDF 변환 → 데스크탑 업로드**까지 연결해주는 혁신적인 브릿지 솔루션입니다.

### 주요 Pain Point
데스크탑에서 스캐너가 없을 때, 모바일로 문서를 촬영하고 바로 PDF로 변환 후 업로드하는 과정이 번거롭고 비효율적입니다.

### 솔루션
- Desktop Widget + Mobile Capture PWA + Backend API + Realtime 통신
- **Free 기능**: PDF 변환
- **Paid 기능**: 이미지 압축 + AI 보정 후 PDF 변환

## 🏗️ 시스템 아키텍처

```
[Desktop Widget] <--Realtime--> [Backend API] <---> [Supabase DB]
       |                              |
       |                              v
       |                         [S3 Storage]
       v
[Mobile Capture PWA] --> PDF 변환 / AI 처리 --> 업로드
```

### 기술 스택

- **Backend**: Vercel Edge Functions + API Routes (Node.js/TypeScript)
- **Database**: Supabase PostgreSQL (세션 관리)
- **Realtime**: Supabase Realtime Channels
- **Storage**: AWS S3 (presigned URL)
- **Frontend Widget**: TypeScript + Rollup (UMD/ESM)
- **Mobile PWA**: React + Vite
- **PDF 변환**: pdf-lib
- **AI 이미지 보정**: OpenAI API
- **배포**: Vercel (Backend + PWA), CDN (Widget)

## 📁 프로젝트 구조

```
/
├── backend/                    # Vercel API Routes
│   ├── api/
│   │   ├── session/
│   │   │   ├── create.ts
│   │   │   ├── [id].ts
│   │   │   └── [id]/
│   │   │       └── complete.ts
│   │   ├── upload/
│   │   │   └── signed-url.ts
│   │   └── process/
│   │       ├── pdf-convert.ts
│   │       └── ai-enhance.ts
│   ├── lib/
│   └── types/
├── frontend/
│   ├── widget/                 # Desktop Widget SDK
│   │   ├── src/
│   │   └── dist/
│   └── pwa/                    # Mobile Capture PWA
│       ├── src/
│       │   ├── pages/
│       │   ├── components/
│       │   └── utils/
│       └── public/
├── supabase-schema.sql
├── .env.example
└── README.md
```

## 🚀 시작하기

### 1. 환경 설정

```bash
# 저장소 클론
git clone <repository-url>
cd docskan

# 의존성 설치
npm install

# 환경 변수 설정
cp .env.example .env
# .env 파일을 열어 실제 값으로 수정
```

### 2. Supabase 설정

1. [Supabase](https://supabase.com)에서 새 프로젝트 생성
2. SQL Editor에서 `supabase-schema.sql` 실행
3. API Keys 복사하여 `.env`에 추가

### 3. AWS S3 설정

1. S3 버킷 생성 (`docskan-temp`)
2. CORS 설정:
```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "POST"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```
3. Lifecycle Rule 설정: 24시간 후 자동 삭제
4. IAM 사용자 생성 및 Access Key를 `.env`에 추가

### 4. 개발 서버 실행

```bash
# Backend (Vercel Dev Server)
npm run dev:backend

# Widget
npm run dev:widget

# PWA
npm run dev:pwa
```

## 📋 API 명세

### POST /api/session/create
새 세션 생성

**Response:**
```json
{
  "sessionId": "uuid",
  "qrData": "https://pwa.docskan.com/scan?sid=uuid",
  "expiresAt": "2025-10-08T12:30:00Z"
}
```

### GET /api/session/:id
세션 상태 조회

**Response:**
```json
{
  "status": "pending|uploading|processing|completed|expired|error",
  "fileUrl": "https://s3.../file.pdf",
  "progress": 75,
  "expiresAt": "2025-10-08T12:30:00Z"
}
```

### GET /api/upload/signed-url
Presigned URL 생성

**Query Parameters:**
- `sessionId`: 세션 ID
- `fileName`: 파일명
- `mimeType`: MIME 타입

**Response:**
```json
{
  "uploadUrl": "https://s3.../presigned-url",
  "fileKey": "temp/session-id/file-key"
}
```

### POST /api/session/:id/complete
업로드 완료 처리

**Body:**
```json
{
  "fileKey": "temp/session-id/file-key",
  "processingType": "free|paid"
}
```

**Response:**
```json
{
  "status": "processing",
  "message": "PDF conversion started"
}
```

## 🧪 테스트 시나리오

1. **E2E 테스트**
   - Desktop에서 Widget 초기화 → QR 생성
   - Mobile에서 QR 스캔 → 촬영 → Free 업로드
   - Desktop에서 진행률 확인 → 완료 후 fileUrl 수신

2. **Paid 기능 테스트**
   - Mobile에서 Paid 선택 → AI 보정 → 업로드
   - 화질 향상 확인

3. **에러 케이스**
   - Session 만료 (30분 초과)
   - 파일 크기 초과 (15MB+)
   - 네트워크 끊김 중 업로드
   - 잘못된 MIME 타입

## 🔒 보안 체크리스트

- ✅ sessionId 서버 검증
- ✅ MIME 타입 확인 (image/jpeg, image/png, application/pdf)
- ✅ 파일 크기 제한 (15MB)
- ✅ presigned URL 만료 시간 (10분)
- ✅ API Rate Limiting
- ✅ 에러 응답 시 스택 트레이스 숨김

## 📦 배포

### Backend
```bash
npm run build:backend
vercel --prod
```

### Widget
```bash
npm run build:widget
# dist/ 폴더를 CDN에 업로드 (unpkg, jsDelivr)
```

### PWA
```bash
npm run build:pwa
vercel --prod
```

## 📚 참고 자료

- [Supabase Documentation](https://supabase.com/docs)
- [Vercel Documentation](https://vercel.com/docs)
- [pdf-lib](https://pdf-lib.js.org/)
- [AWS S3 Presigned URL](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUpload.html)

## 📄 라이선스

MIT License

---

**Docskan Team** | Phase 1 Development

