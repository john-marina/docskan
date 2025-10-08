-- Docskan Phase 4: Analytics & Events Schema
-- Run this after Phase 1 and Phase 2 schemas

-- =============================================
-- EVENTS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  session_id UUID REFERENCES sessions(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  event_category TEXT NOT NULL DEFAULT 'general',
  details JSONB DEFAULT '{}'::jsonb,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_events_user_id ON events(user_id);
CREATE INDEX idx_events_session_id ON events(session_id);
CREATE INDEX idx_events_type ON events(event_type);
CREATE INDEX idx_events_category ON events(event_category);
CREATE INDEX idx_events_created_at ON events(created_at DESC);
CREATE INDEX idx_events_user_created ON events(user_id, created_at DESC);

-- Composite index for common queries
CREATE INDEX idx_events_category_type_created ON events(event_category, event_type, created_at DESC);

-- Enable RLS
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own events"
  ON events FOR SELECT
  USING (auth.uid() = user_id);

-- Service role can manage all events
CREATE POLICY "Service role can manage events"
  ON events
  USING (true)
  WITH CHECK (true);

-- =============================================
-- EVENT TYPES REFERENCE
-- =============================================
COMMENT ON TABLE events IS 'System-wide event tracking and audit trail';
COMMENT ON COLUMN events.event_type IS 
  'Event types: session_created, session_expired, upload_started, upload_completed, 
   pdf_converted, ai_enhanced, error_occurred, plan_upgraded, plan_downgraded, 
   billing_succeeded, billing_failed, user_registered, user_login, etc.';
COMMENT ON COLUMN events.event_category IS 
  'Categories: session, upload, processing, billing, auth, error, admin';

-- =============================================
-- DASHBOARD METRICS FUNCTION
-- =============================================
CREATE OR REPLACE FUNCTION get_dashboard_metrics(
  p_start_date TIMESTAMP WITH TIME ZONE DEFAULT NOW() - INTERVAL '30 days',
  p_end_date TIMESTAMP WITH TIME ZONE DEFAULT NOW()
)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    -- Active users (last 24 hours)
    'activeUsers', (
      SELECT COUNT(DISTINCT user_id) 
      FROM sessions 
      WHERE created_at > NOW() - INTERVAL '24 hours'
        AND user_id IS NOT NULL
    ),
    
    -- Sessions today
    'sessionsToday', (
      SELECT COUNT(*) 
      FROM sessions 
      WHERE created_at::date = CURRENT_DATE
    ),
    
    -- Average processing time (last 24 hours)
    'avgProcessingTime', (
      SELECT ROUND(
        AVG(EXTRACT(EPOCH FROM (completed_at - created_at)))::numeric, 2
      )
      FROM jobs
      WHERE status = 'completed' 
        AND completed_at > NOW() - INTERVAL '24 hours'
    ),
    
    -- Success rate (last 24 hours)
    'successRate', (
      SELECT ROUND(
        (COUNT(*) FILTER (WHERE status = 'completed')::numeric / 
         NULLIF(COUNT(*), 0)::numeric) * 100, 2
      )
      FROM jobs
      WHERE created_at > NOW() - INTERVAL '24 hours'
    ),
    
    -- Sessions over time (last 30 days)
    'sessionsOverTime', (
      SELECT json_agg(
        json_build_object(
          'date', date_series::date,
          'count', COALESCE(session_count, 0)
        ) ORDER BY date_series
      )
      FROM generate_series(
        p_start_date::date,
        p_end_date::date,
        '1 day'::interval
      ) AS date_series
      LEFT JOIN (
        SELECT 
          DATE(created_at) as session_date,
          COUNT(*) as session_count
        FROM sessions
        WHERE created_at BETWEEN p_start_date AND p_end_date
        GROUP BY DATE(created_at)
      ) s ON date_series::date = s.session_date
    ),
    
    -- Recent events (last 50)
    'recentEvents', (
      SELECT json_agg(
        json_build_object(
          'id', e.id,
          'event_type', e.event_type,
          'event_category', e.event_category,
          'user_id', e.user_id,
          'session_id', e.session_id,
          'details', e.details,
          'created_at', e.created_at
        ) ORDER BY e.created_at DESC
      )
      FROM (
        SELECT * FROM events 
        ORDER BY created_at DESC 
        LIMIT 50
      ) e
    ),
    
    -- Event counts by category
    'eventsByCategory', (
      SELECT json_object_agg(
        event_category,
        event_count
      )
      FROM (
        SELECT 
          event_category,
          COUNT(*) as event_count
        FROM events
        WHERE created_at > NOW() - INTERVAL '24 hours'
        GROUP BY event_category
      ) ec
    ),
    
    -- Top users by sessions
    'topUsers', (
      SELECT json_agg(
        json_build_object(
          'user_id', s.user_id,
          'email', u.email,
          'session_count', s.session_count
        )
      )
      FROM (
        SELECT 
          user_id,
          COUNT(*) as session_count
        FROM sessions
        WHERE user_id IS NOT NULL
          AND created_at > NOW() - INTERVAL '7 days'
        GROUP BY user_id
        ORDER BY COUNT(*) DESC
        LIMIT 10
      ) s
      LEFT JOIN users u ON s.user_id = u.id
    )
  ) INTO result;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- EVENT AGGREGATION FUNCTIONS
-- =============================================

-- Get event counts by type
CREATE OR REPLACE FUNCTION get_event_counts_by_type(
  p_days INTEGER DEFAULT 7
)
RETURNS TABLE (
  event_type TEXT,
  event_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.event_type,
    COUNT(*) as event_count
  FROM events e
  WHERE e.created_at > NOW() - (p_days || ' days')::INTERVAL
  GROUP BY e.event_type
  ORDER BY COUNT(*) DESC;
END;
$$ LANGUAGE plpgsql;

-- Get user activity timeline
CREATE OR REPLACE FUNCTION get_user_activity(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 100
)
RETURNS TABLE (
  event_type TEXT,
  event_category TEXT,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.event_type,
    e.event_category,
    e.details,
    e.created_at
  FROM events e
  WHERE e.user_id = p_user_id
  ORDER BY e.created_at DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- CLEANUP FUNCTION
-- =============================================

-- Clean up old events (older than 90 days)
CREATE OR REPLACE FUNCTION cleanup_old_events()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  WITH deleted AS (
    DELETE FROM events
    WHERE created_at < NOW() - INTERVAL '90 days'
    RETURNING id
  )
  SELECT COUNT(*) INTO deleted_count FROM deleted;
  
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Schedule cleanup (run via cron or manually)
-- SELECT cron.schedule('cleanup-old-events', '0 2 * * *', 'SELECT cleanup_old_events();');

