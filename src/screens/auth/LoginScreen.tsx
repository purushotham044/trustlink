// ============================================================
// TrustLink — Executive Login Screen
// Supports Passwordless Email OTP, Password, and Google OAuth
// ============================================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/common/TextInput';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { useAuth } from '@/hooks/useAuth';
import { useGuest } from '@/context/GuestContext';
import { normalizePhoneNumber } from '@/services/authService';

interface LoginScreenProps {
  onNavigateToRegister: () => void;
}

type AuthMode = 'PHONE_OTP' | 'EMAIL_OTP' | 'PASSWORD';

export function LoginScreen({ onNavigateToRegister }: LoginScreenProps) {
  const {
    signInWithEmail,
    sendEmailOtp,
    verifyEmailOtp,
    sendPhoneOtp,
    verifyPhoneOtp,
    signInWithGoogle,
    loading,
  } = useAuth();
  const { enterGuestMode } = useGuest();

  const [authMode, setAuthMode] = useState<AuthMode>('PHONE_OTP');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer: any;
    if (resendCountdown > 0) {
      timer = setInterval(() => {
        setResendCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const formatAuthError = (errString: string): string => {
    const lower = errString.toLowerCase();
    if (lower.includes('invalid login credentials')) {
      return 'Invalid email or password. Please verify your credentials or sign in with OTP.';
    }
    if (lower.includes('token has expired') || lower.includes('otp expired')) {
      return 'The verification OTP has expired. Please request a new code.';
    }
    if (lower.includes('invalid token') || lower.includes('token is invalid')) {
      return 'Invalid OTP verification code. Please check the 6-digit code sent to you.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Email not confirmed. Please check your inbox or sign in with OTP.';
    }
    if (lower.includes('rate limit') || lower.includes('too many requests')) {
      return 'Too many requests. Please wait a moment before requesting another OTP.';
    }
    if (lower.includes('phone') && lower.includes('invalid')) {
      return 'Invalid phone number format. Please include your country code (e.g., +1 for US, +91 for India).';
    }
    return errString;
  };

  const handleSendPhoneOtp = async () => {
    setError(null);
    setSuccessMessage(null);

    const cleanPhone = normalizePhoneNumber(phone);
    if (!cleanPhone) {
      setError('Please enter your mobile phone number.');
      return;
    }
    if (!/^\+[1-9]\d{6,14}$/.test(cleanPhone)) {
      setError('Please enter a valid international number with country code (e.g., +12345678900 or +919876543210).');
      return;
    }

    const result = await sendPhoneOtp(cleanPhone);
    if (result.success) {
      setPhone(cleanPhone);
      setOtpSent(true);
      setResendCountdown(60);
      setSuccessMessage(`A 6-digit verification code was sent via SMS to ${cleanPhone}`);
    } else {
      setError(formatAuthError(result.error ?? 'Failed to send SMS verification code.'));
    }
  };

  const handleVerifyPhoneOtp = async () => {
    setError(null);

    const cleanPhone = normalizePhoneNumber(phone);
    const cleanOtp = otpCode.trim();

    if (cleanOtp.length < 6) {
      setError('Please enter the 6-digit verification OTP.');
      return;
    }

    const result = await verifyPhoneOtp(cleanPhone, cleanOtp);
    if (!result.success) {
      setError(formatAuthError(result.error ?? 'Verification failed. Please check the SMS code.'));
    }
  };

  const handleSendEmailOtp = async () => {
    setError(null);
    setSuccessMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address to receive an OTP.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    const result = await sendEmailOtp(cleanEmail);
    if (result.success) {
      setOtpSent(true);
      setResendCountdown(60);
      setSuccessMessage(`A 6-digit verification code was sent to ${cleanEmail}`);
    } else {
      setError(formatAuthError(result.error ?? 'Failed to send verification code.'));
    }
  };

  const handleVerifyEmailOtp = async () => {
    setError(null);

    const cleanEmail = email.trim();
    const cleanOtp = otpCode.trim();

    if (cleanOtp.length < 6) {
      setError('Please enter the 6-digit verification OTP.');
      return;
    }

    const result = await verifyEmailOtp(cleanEmail, cleanOtp);
    if (!result.success) {
      setError(formatAuthError(result.error ?? 'Verification failed. Please check the code.'));
    }
  };

  const handlePasswordLogin = async () => {
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    const result = await signInWithEmail(cleanEmail, password);
    if (!result.success) {
      setError(formatAuthError(result.error ?? 'Sign-in failed. Please verify your credentials.'));
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    const result = await signInWithGoogle();
    if (!result.success && result.error !== 'Sign-in was cancelled') {
      setError(formatAuthError(result.error ?? 'Google sign-in failed.'));
    }
  };

  const handleGuestLogin = () => {
    setError(null);
    enterGuestMode();
  };

  const resetOtpState = () => {
    setOtpSent(false);
    setOtpCode('');
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardView}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Header */}
        <View style={styles.header}>
          <View style={styles.logoMark}>
            <Feather name="shield" size={28} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>TRUSTLINK</Text>
          <Text style={styles.subtitle}>Verifiable Document Integrity Vault</Text>
        </View>

        {/* Auth Card */}
        <View style={styles.card}>
          <ErrorBanner message={error} />

          {successMessage && (
            <View style={styles.successBanner}>
              <Feather name="check-circle" size={14} color={COLORS.success} />
              <Text style={styles.successText}>{successMessage}</Text>
            </View>
          )}

          {/* Mode Selector Tabs */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tabButton, authMode === 'PHONE_OTP' && styles.tabButtonActive]}
              onPress={() => {
                setAuthMode('PHONE_OTP');
                resetOtpState();
              }}
              activeOpacity={0.8}
            >
              <Feather
                name="smartphone"
                size={13}
                color={authMode === 'PHONE_OTP' ? COLORS.primary : COLORS.textMuted}
              />
              <Text style={[styles.tabText, authMode === 'PHONE_OTP' && styles.tabTextActive]}>
                SMS OTP
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, authMode === 'EMAIL_OTP' && styles.tabButtonActive]}
              onPress={() => {
                setAuthMode('EMAIL_OTP');
                resetOtpState();
              }}
              activeOpacity={0.8}
            >
              <Feather
                name="mail"
                size={13}
                color={authMode === 'EMAIL_OTP' ? COLORS.primary : COLORS.textMuted}
              />
              <Text style={[styles.tabText, authMode === 'EMAIL_OTP' && styles.tabTextActive]}>
                Email OTP
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, authMode === 'PASSWORD' && styles.tabButtonActive]}
              onPress={() => {
                setAuthMode('PASSWORD');
                resetOtpState();
              }}
              activeOpacity={0.8}
            >
              <Feather
                name="key"
                size={13}
                color={authMode === 'PASSWORD' ? COLORS.primary : COLORS.textMuted}
              />
              <Text style={[styles.tabText, authMode === 'PASSWORD' && styles.tabTextActive]}>
                Password
              </Text>
            </TouchableOpacity>
          </View>

          {/* ── Phone SMS OTP Flow (Twilio) ───────────────────────── */}
          {authMode === 'PHONE_OTP' && (
            <View>
              {!otpSent ? (
                <>
                  <TextInput
                    label="Mobile Phone Number"
                    placeholder="+1 234 567 8900"
                    value={phone}
                    onChangeText={(text) => {
                      setPhone(text);
                      if (error) setError(null);
                    }}
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />

                  <Text style={styles.inputHelperText}>
                    Enter with international country code (e.g. +1, +91, +44)
                  </Text>

                  <Button
                    label="Send SMS Code"
                    onPress={handleSendPhoneOtp}
                    loading={loading}
                    fullWidth
                    style={styles.actionButton}
                  />
                </>
              ) : (
                <>
                  <View style={styles.emailPill}>
                    <Text style={styles.emailPillText} numberOfLines={1}>
                      Sent to: <Text style={{ fontWeight: TYPOGRAPHY.bold }}>{phone}</Text>
                    </Text>
                    <TouchableOpacity onPress={resetOtpState}>
                      <Text style={styles.changeEmailText}>Change</Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    label="6-Digit SMS Code"
                    placeholder="123456"
                    value={otpCode}
                    onChangeText={(text) => {
                      setOtpCode(text.replace(/[^0-9]/g, '').slice(0, 6));
                      if (error) setError(null);
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                  />

                  <Button
                    label="Verify & Access Vault"
                    onPress={handleVerifyPhoneOtp}
                    loading={loading}
                    fullWidth
                    style={styles.actionButton}
                  />

                  <TouchableOpacity
                    style={styles.resendContainer}
                    onPress={handleSendPhoneOtp}
                    disabled={resendCountdown > 0 || loading}
                  >
                    <Feather
                      name="refresh-cw"
                      size={12}
                      color={resendCountdown > 0 ? COLORS.textMuted : COLORS.primary}
                    />
                    <Text
                      style={[
                        styles.resendText,
                        { color: resendCountdown > 0 ? COLORS.textMuted : COLORS.primary },
                      ]}
                    >
                      {resendCountdown > 0 ? `Resend code in ${resendCountdown}s` : 'Resend Code'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {/* ── Email OTP Flow ─────────────────────────────────── */}
          {authMode === 'EMAIL_OTP' && (
            <View>
              {!otpSent ? (
                <>
                  <TextInput
                    label="Work Email"
                    placeholder="name@company.com"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (error) setError(null);
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />

                  <Button
                    label="Send Verification Code"
                    onPress={handleSendEmailOtp}
                    loading={loading}
                    fullWidth
                    style={styles.actionButton}
                  />
                </>
              ) : (
                <>
                  <View style={styles.emailPill}>
                    <Text style={styles.emailPillText} numberOfLines={1}>
                      Sent to: <Text style={{ fontWeight: TYPOGRAPHY.bold }}>{email}</Text>
                    </Text>
                    <TouchableOpacity onPress={resetOtpState}>
                      <Text style={styles.changeEmailText}>Change</Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    label="6-Digit Verification Code"
                    placeholder="123456"
                    value={otpCode}
                    onChangeText={(text) => {
                      setOtpCode(text.replace(/[^0-9]/g, '').slice(0, 6));
                      if (error) setError(null);
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                  />

                  <Button
                    label="Verify & Access Vault"
                    onPress={handleVerifyEmailOtp}
                    loading={loading}
                    fullWidth
                    style={styles.actionButton}
                  />

                  <TouchableOpacity
                    style={styles.resendContainer}
                    onPress={handleSendEmailOtp}
                    disabled={resendCountdown > 0 || loading}
                  >
                    <Feather
                      name="refresh-cw"
                      size={12}
                      color={resendCountdown > 0 ? COLORS.textMuted : COLORS.primary}
                    />
                    <Text
                      style={[
                        styles.resendText,
                        { color: resendCountdown > 0 ? COLORS.textMuted : COLORS.primary },
                      ]}
                    >
                      {resendCountdown > 0 ? `Resend code in ${resendCountdown}s` : 'Resend Code'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {/* ── Password Flow ─────────────────────────────────── */}
          {authMode === 'PASSWORD' && (
            <View>
              <TextInput
                label="Email"
                placeholder="name@company.com"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (error) setError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />

              <TextInput
                label="Password"
                placeholder="••••••••••••"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (error) setError(null);
                }}
                secureTextEntry
              />

              <Button
                label="Sign In with Password"
                onPress={handlePasswordLogin}
                loading={loading}
                fullWidth
                style={styles.actionButton}
              />
            </View>
          )}

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or continue with</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Google OAuth Button */}
          <TouchableOpacity
            style={styles.googleButton}
            onPress={handleGoogleLogin}
            disabled={loading}
            activeOpacity={0.75}
          >
            <MaterialCommunityIcons name="google" size={18} color="#EA4335" />
            <Text style={styles.googleText}>Continue with Google</Text>
          </TouchableOpacity>

          {/* Guest Login Button */}
          <TouchableOpacity
            style={styles.guestButton}
            onPress={handleGuestLogin}
            disabled={loading}
            activeOpacity={0.75}
            testID="guest-login-button"
          >
            <Feather name="user" size={17} color={COLORS.primary} />
            <Text style={styles.guestText}>Continue as Guest</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>New to TrustLink? </Text>
          <TouchableOpacity onPress={onNavigateToRegister}>
            <Text style={styles.footerLink}>Create Account</Text>
          </TouchableOpacity>
        </View>

        {/* Security Trust Note */}
        <View style={styles.securityNote}>
          <Feather name="lock" size={12} color={COLORS.textMuted} />
          <Text style={styles.securityText}>
            Protected by PostgreSQL RLS & Secure Supabase Auth
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xxxl,
    paddingBottom: SPACING.xxl,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  logoMark: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
    shadowColor: 'rgba(15, 23, 42, 0.08)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  title: {
    fontSize: TYPOGRAPHY.xl,
    fontWeight: TYPOGRAPHY.bold,
    color: COLORS.textPrimary,
    letterSpacing: 3,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: TYPOGRAPHY.xs,
    color: COLORS.textMuted,
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    marginBottom: SPACING.lg,
    shadowColor: 'rgba(15, 23, 42, 0.05)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
    marginBottom: SPACING.lg,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  tabButtonActive: {
    backgroundColor: COLORS.surface,
    shadowColor: 'rgba(0,0,0,0.08)',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.medium,
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.bold,
  },
  actionButton: {
    marginTop: SPACING.xs,
  },
  inputHelperText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: -SPACING.sm,
    marginBottom: SPACING.md,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
  },
  successText: {
    fontSize: 12,
    color: COLORS.success,
    flex: 1,
  },
  emailPill: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  emailPillText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flex: 1,
  },
  changeEmailText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.bold,
    marginLeft: SPACING.sm,
  },
  resendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: SPACING.md,
    paddingVertical: 4,
  },
  resendText: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.semibold,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.lg,
    gap: SPACING.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  googleText: {
    fontSize: TYPOGRAPHY.sm,
    color: COLORS.textPrimary,
    fontWeight: TYPOGRAPHY.medium,
  },
  guestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.primaryMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
  },
  guestText: {
    fontSize: TYPOGRAPHY.sm,
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.semibold,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  footerText: {
    fontSize: TYPOGRAPHY.sm,
    color: COLORS.textMuted,
  },
  footerLink: {
    fontSize: TYPOGRAPHY.sm,
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.bold,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  securityText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
