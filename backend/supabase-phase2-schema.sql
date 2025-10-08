-- Docskan Phase 2: User Authentication & Billing Schema
-- Run this after Phase 1 schemas (supabase-schema.sql and supabase-jobs-schema.sql)

-- =============================================
-- 1. USERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  plan_id UUID REFERENCES plans(id),
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_plan_id ON users(plan_id);

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  USING (auth.uid() = id);

-- =============================================
-- 2. PLANS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  description TEXT,
  session_limit_daily INTEGER NOT NULL,
  ai_enhance_enabled BOOLEAN DEFAULT false,
  max_file_size INTEGER DEFAULT 15728640,
  priority INTEGER DEFAULT 0,
  price_monthly NUMERIC(10,2),
  price_yearly NUMERIC(10,2),
  features JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_session_limit CHECK (session_limit_daily >= -1)
);

CREATE INDEX idx_plans_name ON plans(name);

-- Insert default plans
INSERT INTO plans (name, display_name, description, session_limit_daily, ai_enhance_enabled, price_monthly, price_yearly, features) VALUES
('free', 'Free', '개인 사용자를 위한 무료 플랜', 10, false, 0, 0, '["PDF 변환", "10개/일 세션", "기본 지원"]'::jsonb),
('pro', 'Pro', '전문가를 위한 프로 플랜', 100, true, 9.99, 99, '["AI 보정", "100개/일 세션", "우선 처리", "이메일 지원"]'::jsonb),
('business', 'Business', '팀 및 기업용 플랜', -1, true, 49.99, 499, '["무제한 세션", "AI 보정", "팀 공유", "API 접근", "전담 지원"]'::jsonb)
ON CONFLICT (name) DO NOTHING;

-- Allow public read access to plans
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view plans"
  ON plans FOR SELECT
  USING (true);

-- =============================================
-- 3. BILLING TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS billing (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  paddle_subscription_id TEXT UNIQUE,
  paddle_customer_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  plan_id UUID REFERENCES plans(id),
  next_billing_date DATE,
  cancel_at_period_end BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_billing_status CHECK (status IN ('active', 'past_due', 'canceled', 'paused', 'trialing'))
);

CREATE INDEX idx_billing_user_id ON billing(user_id);
CREATE INDEX idx_billing_paddle_subscription_id ON billing(paddle_subscription_id);
CREATE INDEX idx_billing_status ON billing(status);

-- Enable RLS
ALTER TABLE billing ENABLE ROW LEVEL SECURITY;

-- RLS Policies for billing
CREATE POLICY "Users can view own billing"
  ON billing FOR SELECT
  USING (auth.uid() = user_id);

-- =============================================
-- 4. MODIFY SESSIONS TABLE
-- =============================================
-- Add user_id column to sessions table
ALTER TABLE sessions 
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

-- Update RLS policies for sessions
DROP POLICY IF EXISTS "Anyone can read their own session" ON sessions;
DROP POLICY IF EXISTS "Anyone can create session" ON sessions;
DROP POLICY IF EXISTS "Anyone can update their session" ON sessions;

CREATE POLICY "Users can view own sessions or anonymous"
  ON sessions FOR SELECT
  USING (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "Users can create sessions"
  ON sessions FOR INSERT
  WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "Users can update own sessions"
  ON sessions FOR UPDATE
  USING (user_id = auth.uid() OR user_id IS NULL);

-- =============================================
-- 5. FUNCTIONS
-- =============================================

-- Function: Auto-create user profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  free_plan_id UUID;
BEGIN
  -- Get free plan ID
  SELECT id INTO free_plan_id FROM plans WHERE name = 'free' LIMIT 1;
  
  -- Create user profile
  INSERT INTO public.users (id, email, name, plan_id)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    free_plan_id
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Create user profile on auth.users insert
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Function: Get user's current plan
CREATE OR REPLACE FUNCTION get_user_plan(p_user_id UUID)
RETURNS TABLE (
  plan_name TEXT,
  session_limit_daily INTEGER,
  ai_enhance_enabled BOOLEAN,
  max_file_size INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.name,
    p.session_limit_daily,
    p.ai_enhance_enabled,
    p.max_file_size
  FROM users u
  JOIN plans p ON u.plan_id = p.id
  WHERE u.id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Check if user can create session (daily limit)
CREATE OR REPLACE FUNCTION can_create_session(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_limit INTEGER;
  v_count INTEGER;
BEGIN
  -- Get user's daily session limit
  SELECT session_limit_daily INTO v_limit
  FROM users u
  JOIN plans p ON u.plan_id = p.id
  WHERE u.id = p_user_id;
  
  -- If no limit found or unlimited (-1), return true
  IF v_limit IS NULL OR v_limit = -1 THEN
    RETURN TRUE;
  END IF;
  
  -- Count today's sessions
  SELECT COUNT(*) INTO v_count
  FROM sessions
  WHERE user_id = p_user_id
    AND created_at >= CURRENT_DATE;
  
  -- Return true if under limit
  RETURN v_count < v_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Update user's plan
CREATE OR REPLACE FUNCTION update_user_plan(
  p_user_id UUID,
  p_plan_name TEXT
)
RETURNS VOID AS $$
DECLARE
  v_plan_id UUID;
BEGIN
  -- Get plan ID
  SELECT id INTO v_plan_id
  FROM plans
  WHERE name = p_plan_name;
  
  IF v_plan_id IS NULL THEN
    RAISE EXCEPTION 'Plan not found: %', p_plan_name;
  END IF;
  
  -- Update user's plan
  UPDATE users
  SET plan_id = v_plan_id,
      updated_at = NOW()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 6. COMMENTS
-- =============================================
COMMENT ON TABLE users IS 'User profiles linked to Supabase Auth';
COMMENT ON TABLE plans IS 'Subscription plans (Free, Pro, Business)';
COMMENT ON TABLE billing IS 'Paddle billing information';
COMMENT ON COLUMN plans.session_limit_daily IS 'Daily session limit. -1 = unlimited';
COMMENT ON COLUMN plans.features IS 'JSON array of plan features for display';

