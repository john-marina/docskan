/**
 * Queue Management for Async Processing
 * 
 * 비동기 작업을 위한 간단한 Queue 시스템
 * Phase 1: Supabase 테이블 기반 Queue
 * Phase 2: Redis/BullMQ 등으로 업그레이드 가능
 */

import { supabase } from './supabase';

export type JobType = 'pdf-convert' | 'ai-enhance' | 'notification';
export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Job {
  id: string;
  type: JobType;
  status: JobStatus;
  payload: Record<string, any>;
  attempts: number;
  max_attempts: number;
  error_message?: string;
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

/**
 * Job을 Queue에 추가
 */
export async function enqueueJob(
  type: JobType,
  payload: Record<string, any>,
  options?: {
    maxAttempts?: number;
    priority?: number;
  }
): Promise<string> {
  const { maxAttempts = 3, priority = 0 } = options || {};

  const { data, error } = await supabase
    .from('jobs')
    .insert({
      type,
      status: 'pending',
      payload,
      attempts: 0,
      max_attempts: maxAttempts,
      priority,
    })
    .select('id')
    .single();

  if (error) {
    throw new Error(`Failed to enqueue job: ${error.message}`);
  }

  return data.id;
}

/**
 * 다음 처리할 Job 가져오기
 */
export async function dequeueJob(type?: JobType): Promise<Job | null> {
  let query = supabase
    .from('jobs')
    .select('*')
    .eq('status', 'pending')
    .order('priority', { ascending: false })
    .order('created_at', { ascending: true })
    .limit(1);

  if (type) {
    query = query.eq('type', type);
  }

  const { data, error } = await query.single();

  if (error || !data) {
    return null;
  }

  // Job을 'processing' 상태로 변경
  const { error: updateError } = await supabase
    .from('jobs')
    .update({
      status: 'processing',
      started_at: new Date().toISOString(),
      attempts: data.attempts + 1,
    })
    .eq('id', data.id);

  if (updateError) {
    console.error('Failed to update job status:', updateError);
    return null;
  }

  return { ...data, status: 'processing', attempts: data.attempts + 1 };
}

/**
 * Job 완료 처리
 */
export async function completeJob(
  jobId: string,
  result?: Record<string, any>
): Promise<void> {
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      payload: result
        ? { ...((await getJob(jobId))?.payload || {}), result }
        : undefined,
    })
    .eq('id', jobId);

  if (error) {
    throw new Error(`Failed to complete job: ${error.message}`);
  }
}

/**
 * Job 실패 처리
 */
export async function failJob(
  jobId: string,
  errorMessage: string,
  retry: boolean = true
): Promise<void> {
  const job = await getJob(jobId);

  if (!job) {
    throw new Error('Job not found');
  }

  // 재시도 가능한 경우
  if (retry && job.attempts < job.max_attempts) {
    await supabase
      .from('jobs')
      .update({
        status: 'pending',
        error_message: errorMessage,
        started_at: null,
      })
      .eq('id', jobId);
  } else {
    // 최대 시도 횟수 초과 또는 재시도 불가
    await supabase
      .from('jobs')
      .update({
        status: 'failed',
        error_message: errorMessage,
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobId);
  }
}

/**
 * Job 조회
 */
export async function getJob(jobId: string): Promise<Job | null> {
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (error || !data) {
    return null;
  }

  return data as Job;
}

/**
 * Job 상태 조회
 */
export async function getJobStatus(jobId: string): Promise<JobStatus | null> {
  const job = await getJob(jobId);
  return job?.status || null;
}

/**
 * 오래된 완료/실패 Job 정리
 */
export async function cleanupOldJobs(daysToKeep: number = 7): Promise<number> {
  const threshold = new Date(
    Date.now() - daysToKeep * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from('jobs')
    .delete()
    .lt('completed_at', threshold)
    .in('status', ['completed', 'failed'])
    .select('id');

  if (error) {
    console.error('Failed to cleanup old jobs:', error);
    return 0;
  }

  return data?.length || 0;
}

