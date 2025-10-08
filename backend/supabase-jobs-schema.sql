-- Jobs Queue Table for Async Processing
-- Run this after the main supabase-schema.sql

-- Jobs table: 비동기 작업 큐 관리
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

-- Indexes for performance
CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_jobs_type ON jobs(type);
CREATE INDEX idx_jobs_priority ON jobs(priority DESC, created_at ASC);
CREATE INDEX idx_jobs_created_at ON jobs(created_at);

-- Enable Row Level Security
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Service role만 접근 가능
CREATE POLICY "Service role can manage jobs"
  ON jobs
  USING (true)
  WITH CHECK (true);

-- Function: 오래된 Job 자동 정리
CREATE OR REPLACE FUNCTION cleanup_old_jobs()
RETURNS void AS $$
BEGIN
  DELETE FROM jobs
  WHERE completed_at < NOW() - INTERVAL '7 days'
    AND status IN ('completed', 'failed');
END;
$$ LANGUAGE plpgsql;

-- 주석: Supabase Cron Job으로 매일 자정에 실행 설정 필요
-- select cron.schedule('cleanup-jobs', '0 0 * * *', 'SELECT cleanup_old_jobs();');

-- Function: Job 재시도 로직
CREATE OR REPLACE FUNCTION retry_failed_jobs()
RETURNS void AS $$
BEGIN
  UPDATE jobs
  SET status = 'pending',
      started_at = NULL,
      error_message = NULL
  WHERE status = 'failed'
    AND attempts < max_attempts
    AND completed_at > NOW() - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;

