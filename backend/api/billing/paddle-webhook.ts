import { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { supabase } from '../../lib/supabase';
import { createErrorResponse } from '../../lib/validation';

/**
 * Paddle Webhook Handler
 * 
 * Handles Paddle subscription events:
 * - subscription_created
 * - subscription_updated
 * - subscription_canceled
 * - subscription_paused
 * - payment_succeeded
 * - payment_failed
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json(
      createErrorResponse('Method not allowed', 'METHOD_NOT_ALLOWED')
    );
  }

  try {
    // Verify Paddle signature
    const signature = req.headers['paddle-signature'] as string;
    const isValid = verifyPaddleSignature(req.body, signature);

    if (!isValid) {
      console.error('Invalid Paddle signature');
      return res.status(401).json(
        createErrorResponse('Invalid signature', 'INVALID_SIGNATURE')
      );
    }

    const event = req.body;
    console.log('Paddle webhook received:', event.event_type);

    // Handle different event types
    switch (event.event_type) {
      case 'subscription_created':
        await handleSubscriptionCreated(event);
        break;

      case 'subscription_updated':
        await handleSubscriptionUpdated(event);
        break;

      case 'subscription_canceled':
        await handleSubscriptionCanceled(event);
        break;

      case 'subscription_paused':
        await handleSubscriptionPaused(event);
        break;

      case 'payment_succeeded':
        await handlePaymentSucceeded(event);
        break;

      case 'payment_failed':
        await handlePaymentFailed(event);
        break;

      default:
        console.log('Unhandled event type:', event.event_type);
    }

    return res.status(200).json({ received: true });
  } catch (error: any) {
    console.error('Paddle webhook error:', error);
    return res.status(500).json(
      createErrorResponse('Webhook processing failed', 'WEBHOOK_ERROR', error.message)
    );
  }
}

/**
 * Verify Paddle webhook signature
 */
function verifyPaddleSignature(payload: any, signature: string): boolean {
  try {
    const publicKey = process.env.PADDLE_PUBLIC_KEY;
    if (!publicKey) {
      console.error('PADDLE_PUBLIC_KEY not set');
      return false;
    }

    // Extract signature parts
    const parts = signature.split(';');
    const timestamp = parts.find(p => p.startsWith('ts='))?.split('=')[1];
    const h1 = parts.find(p => p.startsWith('h1='))?.split('=')[1];

    if (!timestamp || !h1) {
      return false;
    }

    // Create signed payload
    const signedPayload = `${timestamp}:${JSON.stringify(payload)}`;

    // Verify signature
    const expectedSignature = crypto
      .createHmac('sha256', publicKey)
      .update(signedPayload)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(h1),
      Buffer.from(expectedSignature)
    );
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
}

/**
 * Handle subscription created event
 */
async function handleSubscriptionCreated(event: any) {
  const {
    customer_email,
    subscription_id,
    customer_id,
    plan_id,
    next_billed_at,
  } = event.data;

  console.log('Creating subscription for:', customer_email);

  // Find user by email
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('email', customer_email)
    .single();

  if (userError || !user) {
    console.error('User not found for email:', customer_email);
    return;
  }

  // Map Paddle plan ID to our plan name
  const planName = mapPaddlePlanId(plan_id);

  // Get plan from database
  const { data: plan, error: planError } = await supabase
    .from('plans')
    .select('id')
    .eq('name', planName)
    .single();

  if (planError || !plan) {
    console.error('Plan not found:', planName);
    return;
  }

  // Create billing record
  const { error: billingError } = await supabase
    .from('billing')
    .insert({
      user_id: user.id,
      paddle_subscription_id: subscription_id,
      paddle_customer_id: customer_id,
      status: 'active',
      plan_id: plan.id,
      next_billing_date: next_billed_at,
    });

  if (billingError) {
    console.error('Failed to create billing record:', billingError);
    return;
  }

  // Update user's plan
  const { error: updateError } = await supabase
    .from('users')
    .update({ plan_id: plan.id, updated_at: new Date().toISOString() })
    .eq('id', user.id);

  if (updateError) {
    console.error('Failed to update user plan:', updateError);
  }

  console.log(`Subscription created for user ${user.id}, plan: ${planName}`);
}

/**
 * Handle subscription updated event
 */
async function handleSubscriptionUpdated(event: any) {
  const { subscription_id, plan_id, next_billed_at, status } = event.data;

  // Find billing record
  const { data: billing, error: billingError } = await supabase
    .from('billing')
    .select('user_id, id')
    .eq('paddle_subscription_id', subscription_id)
    .single();

  if (billingError || !billing) {
    console.error('Billing record not found');
    return;
  }

  // Map new plan
  const planName = mapPaddlePlanId(plan_id);
  const { data: plan } = await supabase
    .from('plans')
    .select('id')
    .eq('name', planName)
    .single();

  if (!plan) {
    console.error('Plan not found:', planName);
    return;
  }

  // Update billing
  await supabase
    .from('billing')
    .update({
      plan_id: plan.id,
      status: mapPaddleStatus(status),
      next_billing_date: next_billed_at,
      updated_at: new Date().toISOString(),
    })
    .eq('id', billing.id);

  // Update user's plan
  await supabase
    .from('users')
    .update({ plan_id: plan.id, updated_at: new Date().toISOString() })
    .eq('id', billing.user_id);

  console.log(`Subscription updated for user ${billing.user_id}`);
}

/**
 * Handle subscription canceled event
 */
async function handleSubscriptionCanceled(event: any) {
  const { subscription_id } = event.data;

  // Find billing record
  const { data: billing } = await supabase
    .from('billing')
    .select('user_id, id')
    .eq('paddle_subscription_id', subscription_id)
    .single();

  if (!billing) {
    console.error('Billing record not found');
    return;
  }

  // Update billing status
  await supabase
    .from('billing')
    .update({
      status: 'canceled',
      updated_at: new Date().toISOString(),
    })
    .eq('id', billing.id);

  // Revert user to free plan
  const { data: freePlan } = await supabase
    .from('plans')
    .select('id')
    .eq('name', 'free')
    .single();

  if (freePlan) {
    await supabase
      .from('users')
      .update({
        plan_id: freePlan.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', billing.user_id);
  }

  console.log(`Subscription canceled for user ${billing.user_id}`);
}

/**
 * Handle subscription paused event
 */
async function handleSubscriptionPaused(event: any) {
  const { subscription_id } = event.data;

  await supabase
    .from('billing')
    .update({
      status: 'paused',
      updated_at: new Date().toISOString(),
    })
    .eq('paddle_subscription_id', subscription_id);

  console.log(`Subscription paused: ${subscription_id}`);
}

/**
 * Handle payment succeeded event
 */
async function handlePaymentSucceeded(event: any) {
  const { subscription_id } = event.data;

  await supabase
    .from('billing')
    .update({
      status: 'active',
      updated_at: new Date().toISOString(),
    })
    .eq('paddle_subscription_id', subscription_id);

  console.log(`Payment succeeded for: ${subscription_id}`);
}

/**
 * Handle payment failed event
 */
async function handlePaymentFailed(event: any) {
  const { subscription_id } = event.data;

  await supabase
    .from('billing')
    .update({
      status: 'past_due',
      updated_at: new Date().toISOString(),
    })
    .eq('paddle_subscription_id', subscription_id);

  console.log(`Payment failed for: ${subscription_id}`);
}

/**
 * Map Paddle plan ID to our plan name
 */
function mapPaddlePlanId(paddleId: string): string {
  const mapping: Record<string, string> = {
    // TODO: Replace with actual Paddle plan IDs
    pri_01xxx: 'pro',
    pri_02xxx: 'business',
  };

  return mapping[paddleId] || 'free';
}

/**
 * Map Paddle status to our status
 */
function mapPaddleStatus(paddleStatus: string): string {
  const mapping: Record<string, string> = {
    active: 'active',
    past_due: 'past_due',
    canceled: 'canceled',
    paused: 'paused',
    trialing: 'trialing',
  };

  return mapping[paddleStatus] || 'active';
}

