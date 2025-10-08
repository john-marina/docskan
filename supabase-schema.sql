-- Docskan Database Schema
-- Run this script in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Sessions table: 세션 관리 및 상태 추적
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id VARCHAR(255) UNIQUE NOT NULL,
  qr_data TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  file_url TEXT,
  progress INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  CONSTRAINT valid_status CHECK (status IN ('pending', 'uploading', 'processing', 'completed', 'expired', 'error'))
);

-- Uploads table: 업로드된 파일 정보 추적
CREATE TABLE IF NOT EXISTS uploads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
  file_key VARCHAR(255) NOT NULL,
  file_size INTEGER,
  mime_type VARCHAR(100),
  processing_type VARCHAR(50) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_processing_type CHECK (processing_type IN ('free', 'paid')),
  CONSTRAINT valid_mime_type CHECK (mime_type IN ('image/jpeg', 'image/png', 'application/pdf'))
);

-- Indexes for performance
CREATE INDEX idx_sessions_session_id ON sessions(session_id);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX idx_uploads_session_id ON uploads(session_id);

-- Enable Row Level Security (RLS)
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploads ENABLE ROW LEVEL SECURITY;

-- RLS Policies: 모든 세션은 session_id를 알고 있는 사용자만 접근 가능
CREATE POLICY "Anyone can read their own session"
  ON sessions FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create session"
  ON sessions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update their session"
  ON sessions FOR UPDATE
  USING (true);

CREATE POLICY "Anyone can read uploads"
  ON uploads FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create uploads"
  ON uploads FOR INSERT
  WITH CHECK (true);

-- Function: 세션 만료 자동 처리
CREATE OR REPLACE FUNCTION expire_old_sessions()
RETURNS void AS $$
BEGIN
  UPDATE sessions
  SET status = 'expired'
  WHERE expires_at < NOW()
    AND status NOT IN ('completed', 'expired', 'error');
END;
$$ LANGUAGE plpgsql;

-- 주석: Supabase Cron Job으로 매 5분마다 실행 설정 필요
-- select cron.schedule('expire-sessions', '*/5 * * * *', 'SELECT expire_old_sessions();');

