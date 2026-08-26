// ============================================================
// TrustLink Web — Authentication Service
// All auth flows through Supabase Auth + automatic backend audit logging
// ============================================================

import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

export interface AuthResult {
  success: boolean;
  error?: string;
}

async function logAuthAudit(action: 'USER_LOGIN' | 'USER_LOGOUT' | 'USER_REGISTERED', userId?: string, metadata?: Record<string, unknown>) {
  try {
    const targetUserId = userId || (await supabase.auth.getUser()).data.user?.id;
    if (!targetUserId) return;

    await supabase.from('audit_logs').insert({
      user_id: targetUserId,
      action,
      metadata: metadata || {},
    });
  } catch (e) {}
}

/**
 * Sends a 6-digit OTP code to the given email address.
 */
export async function sendEmailOtp(email: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const { error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      shouldCreateUser: true,
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Verifies a 6-digit email OTP code and establishes an authenticated session.
 */
export async function verifyEmailOtp(email: string, token: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'email',
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (data?.user?.id) {
    await logAuthAudit('USER_LOGIN', data.user.id, { method: 'email_otp', email: cleanEmail });
  }

  return { success: true };
}

/**
 * Sends a 6-digit OTP code via Twilio SMS to the given phone number.
 */
export async function sendPhoneOtp(phone: string): Promise<AuthResult> {
  const cleanPhone = phone.trim();
  const { error } = await supabase.auth.signInWithOtp({
    phone: cleanPhone,
    options: {
      shouldCreateUser: true,
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Verifies a 6-digit SMS OTP code sent via Twilio and establishes an authenticated session.
 */
export async function verifyPhoneOtp(phone: string, token: string): Promise<AuthResult> {
  const cleanPhone = phone.trim();
  const cleanToken = token.trim();

  const { data, error } = await supabase.auth.verifyOtp({
    phone: cleanPhone,
    token: cleanToken,
    type: 'sms',
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (data?.user?.id) {
    await logAuthAudit('USER_LOGIN', data.user.id, { method: 'sms_otp', phone: cleanPhone });
  }

  return { success: true };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (data?.user?.id) {
    await logAuthAudit('USER_REGISTERED', data.user.id, { email: cleanEmail, full_name: fullName.trim() });
  }

  return { success: true };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (data?.user?.id) {
    await logAuthAudit('USER_LOGIN', data.user.id, { method: 'email_password', email: cleanEmail });
  }

  return { success: true };
}

export async function signInWithGoogle(): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function getCurrentUser(): Promise<User | null> {
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function signOut(): Promise<void> {
  const { data: user } = await supabase.auth.getUser();
  if (user?.user?.id) {
    await logAuthAudit('USER_LOGOUT', user.user.id);
  }
  await supabase.auth.signOut();
}
