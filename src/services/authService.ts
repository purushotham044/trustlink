// ============================================================
// TrustLink — Authentication Service
//
// All auth flows through Supabase Auth.
// No custom password management.
// No manual JWT handling.
// Passwordless OTP Authentication, Email & Password, Google OAuth.
// Automatically records user security audit logs to PostgreSQL.
// ============================================================

import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

// Required for expo-web-browser OAuth flow on Android
WebBrowser.maybeCompleteAuthSession();

// ── Types ─────────────────────────────────────────────────────

export interface AuthResult {
  success: boolean;
  error?: string;
}

// ── Helpers ───────────────────────────────────────────────────

export function normalizePhoneNumber(phone: string): string {
  return phone.trim().replace(/[\s()-]/g, '');
}

function formatAuthServiceError(err: unknown, fallback: string): string {
  const errObj = err as { message?: string; status?: number; code?: string } | null;
  const rawMessage =
    typeof err === 'string'
      ? err
      : errObj?.message || '';
  const status = errObj?.status;
  const code = errObj?.code;
  const lower = rawMessage.toLowerCase();

  if (
    status === 504 ||
    lower.includes('gateway timeout') ||
    lower.includes('upstream request timeout')
  ) {
    return 'Email service timed out (504). Check your Supabase SMTP settings or enable email auto-confirm in Supabase Auth.';
  }

  if (
    code === 'sms_send_failed' ||
    lower.includes('trial account has expired') ||
    lower.includes('twilio.com/docs/errors/20003')
  ) {
    return 'SMS OTP is unavailable because the connected Twilio trial account has expired. Upgrade Twilio in Supabase Auth or use Email/Password or Guest mode.';
  }

  if (code === 'otp_disabled' || lower.includes('signups not allowed for otp')) {
    return 'OTP sign-in for new users is disabled in Supabase Auth settings.';
  }

  if (
    lower.includes('network request failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror')
  ) {
    return 'Network error: Unable to reach Supabase Auth. Check your internet connection.';
  }

  if (!rawMessage || rawMessage === '{}') {
    return fallback;
  }

  return rawMessage;
}

function parseOAuthCallbackParams(callbackUrl: string): Record<string, string> {
  const result: Record<string, string> = {};
  const hashIndex = callbackUrl.indexOf('#');
  const queryIndex = callbackUrl.indexOf('?');

  const extractSegment = (segment: string) => {
    if (!segment) return;
    const searchParams = new URLSearchParams(segment);
    searchParams.forEach((value, key) => {
      result[key] = value;
    });
  };

  if (queryIndex !== -1) {
    const queryEnd = hashIndex > queryIndex ? hashIndex : callbackUrl.length;
    extractSegment(callbackUrl.slice(queryIndex + 1, queryEnd));
  }

  if (hashIndex !== -1) {
    extractSegment(callbackUrl.slice(hashIndex + 1));
  }

  return result;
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
  } catch {
    // Non-blocking
  }
}

// ── OTP Authentication (Passwordless) ──────────────────────────

/**
 * Sends a 6-digit OTP code to the given email address.
 */
export async function sendEmailOtp(email: string): Promise<AuthResult> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
      },
    });

    if (error) {
      return { success: false, error: formatAuthServiceError(error, 'Failed to send verification code.') };
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: formatAuthServiceError(err, 'Failed to send verification code.') };
  }
}

/**
 * Verifies a 6-digit email OTP code and establishes an authenticated session.
 */
export async function verifyEmailOtp(email: string, token: string): Promise<AuthResult> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.trim();

    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'email',
    });

    if (error) {
      return { success: false, error: formatAuthServiceError(error, 'Verification failed. Please check the code.') };
    }

    if (data?.user?.id) {
      await logAuthAudit('USER_LOGIN', data.user.id, { method: 'email_otp', email: cleanEmail });
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: formatAuthServiceError(err, 'Verification failed. Please check the code.') };
  }
}

/**
 * Sends a 6-digit OTP code via Twilio SMS to the given phone number.
 * Phone number must be in international E.164 format (e.g., +919876543210, +12025550123).
 */
export async function sendPhoneOtp(phone: string): Promise<AuthResult> {
  try {
    const cleanPhone = normalizePhoneNumber(phone);
    const { error } = await supabase.auth.signInWithOtp({
      phone: cleanPhone,
      options: {
        shouldCreateUser: true,
      },
    });

    if (error) {
      return { success: false, error: formatAuthServiceError(error, 'Failed to send SMS verification code.') };
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: formatAuthServiceError(err, 'Failed to send SMS verification code.') };
  }
}

/**
 * Verifies a 6-digit SMS OTP code sent via Twilio and establishes an authenticated session.
 */
export async function verifyPhoneOtp(phone: string, token: string): Promise<AuthResult> {
  try {
    const cleanPhone = normalizePhoneNumber(phone);
    const cleanToken = token.trim();

    const { data, error } = await supabase.auth.verifyOtp({
      phone: cleanPhone,
      token: cleanToken,
      type: 'sms',
    });

    if (error) {
      return { success: false, error: formatAuthServiceError(error, 'Verification failed. Please check the SMS code.') };
    }

    if (data?.user?.id) {
      await logAuthAudit('USER_LOGIN', data.user.id, { method: 'phone_otp', phone: cleanPhone });
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: formatAuthServiceError(err, 'Verification failed. Please check the SMS code.') };
  }
}

// ── Email & Password Authentication ───────────────────────────

/**
 * Register a new user with email and password.
 */
export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<AuthResult> {
  try {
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
      return { success: false, error: formatAuthServiceError(error, 'Registration failed. Please try again.') };
    }

    if (data?.user?.id) {
      await logAuthAudit('USER_REGISTERED', data.user.id, { email: cleanEmail, full_name: fullName.trim() });
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: formatAuthServiceError(err, 'Registration failed. Please try again.') };
  }
}

/**
 * Sign in with email and password.
 */
export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthResult> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      return { success: false, error: formatAuthServiceError(error, 'Sign-in failed. Please verify your credentials.') };
    }

    if (data?.user?.id) {
      await logAuthAudit('USER_LOGIN', data.user.id, { method: 'email_password', email: cleanEmail });
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: formatAuthServiceError(err, 'Sign-in failed. Please verify your credentials.') };
  }
}

// ── Google OAuth ──────────────────────────────────────────────

/**
 * Initiate Google OAuth via Supabase.
 */
export async function signInWithGoogle(): Promise<AuthResult> {
  try {
    const redirectUri =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/auth/callback`
        : makeRedirectUri({
            scheme: 'trustlink',
            path: 'auth/callback',
          });

    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUri,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        return { success: false, error: formatAuthServiceError(error, 'Failed to initiate Google sign-in') };
      }

      return { success: true };
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUri,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (error || !data?.url) {
      return { success: false, error: formatAuthServiceError(error, 'Failed to initiate Google sign-in') };
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUri);

    if (result.type === 'success' && result.url) {
      const params = parseOAuthCallbackParams(result.url);

      if (params.error || params.error_description) {
        return {
          success: false,
          error: params.error_description || params.error || 'Google sign-in failed.',
        };
      }

      if (params.code) {
        const { data: sessionData, error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
        if (exchangeError) {
          return { success: false, error: formatAuthServiceError(exchangeError, 'Failed to exchange OAuth code.') };
        }
        if (sessionData?.user?.id) {
          await logAuthAudit('USER_LOGIN', sessionData.user.id, { method: 'google_oauth' });
        }
        return { success: true };
      }

      const accessToken = params.access_token;
      const refreshToken = params.refresh_token;

      if (accessToken && refreshToken) {
        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (sessionError) {
          return { success: false, error: formatAuthServiceError(sessionError, 'Failed to establish session.') };
        }
        if (sessionData?.user?.id) {
          await logAuthAudit('USER_LOGIN', sessionData.user.id, { method: 'google_oauth' });
        }
        return { success: true };
      }

      return {
        success: false,
        error: `OAuth callback did not return tokens or code. Ensure "${redirectUri}" is added to Supabase Auth Redirect URLs.`,
      };
    }

    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { success: false, error: 'Sign-in was cancelled' };
    }

    return { success: false, error: 'Google sign-in failed' };
  } catch (err) {
    return { success: false, error: formatAuthServiceError(err, 'Google sign-in failed') };
  }
}

// ── Session ───────────────────────────────────────────────────

/**
 * Get the current session (restored from expo-secure-store).
 */
export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/**
 * Get the current authenticated user.
 */
export async function getCurrentUser(): Promise<User | null> {
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

/**
 * Sign out — logs event and clears session from secure store.
 */
export async function signOut(): Promise<void> {
  const { data: user } = await supabase.auth.getUser();
  if (user?.user?.id) {
    await logAuthAudit('USER_LOGOUT', user.user.id);
  }
  await supabase.auth.signOut();
}
