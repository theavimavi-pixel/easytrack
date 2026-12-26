'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AUTH_CHANGE_EVENT,
  AUTH_MODAL_EVENT,
  authenticateUser,
  fetchCloudAuthStatus,
  getCurrentUser,
  hasSeenAutoPrompt,
  markAutoPromptSeen,
  requestCloudEmailCode,
  verifyCloudEmailCode,
} from './auth-store';
import { useAppLang } from './LanguageToggle';

type Step = 'choose' | 'otp';

export function AuthModal() {
  const [lang] = useAppLang();
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [step, setStep] = useState<Step>('choose');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudOtpActive, setCloudOtpActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Listen for manual open triggers (Header Sign In / Account page)
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: 'login' | 'signup' }>).detail;
      setMode(detail?.mode === 'signup' ? 'signup' : 'login');
      setStep('choose');
      setErrorMsg('');
      setInfoMsg('');
      setOtpInput('');
      setCloudOtpActive(false);
      setOpen(true);
      void fetchCloudAuthStatus().then((st) => setCloudAuthReady(st.cloudAuthConfigured));
    };
    const onAuth = () => {
      if (getCurrentUser()) setOpen(false);
    };
    window.addEventListener(AUTH_MODAL_EVENT, onOpen);
    window.addEventListener(AUTH_CHANGE_EVENT, onAuth);
    return () => {
      window.removeEventListener(AUTH_MODAL_EVENT, onOpen);
      window.removeEventListener(AUTH_CHANGE_EVENT, onAuth);
    };
  }, []);

  // Polite auto-popup after 25 seconds for non-logged-in visitors (never interrupts typing)
  useEffect(() => {
    if (getCurrentUser()) return;
    if (hasSeenAutoPrompt()) return;
    if (pathname === '/account') return;

    const timer = window.setTimeout(() => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === 'input' || activeTag === 'select' || activeTag === 'textarea') return;
      if (!getCurrentUser() && !hasSeenAutoPrompt()) {
        markAutoPromptSeen();
        setMode('login');
        setStep('choose');
        setOpen(true);
        void fetchCloudAuthStatus().then((st) => setCloudAuthReady(st.cloudAuthConfigured));
      }
    }, 25000);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markAutoPromptSeen();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  function closeModal() {
    markAutoPromptSeen();
    setOpen(false);
  }

  async function handleSendOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMsg(
        lang === 'hi'
          ? 'कृपया अपना पूरा नाम लिखें।'
          : 'Please enter your full name to create an account.',
      );
      return;
    }

    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg(
        lang === 'hi' ? 'कृपया सही ईमेल पता डालें।' : 'Please enter a valid email address.',
      );
      return;
    }

    if (cloudAuthReady) {
      setSubmitting(true);
      const res = await requestCloudEmailCode(cleaned);
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(
          lang === 'hi'
            ? 'ईमेल OTP भेजने में दिक्कत आई। कृपया थोड़ी देर बाद फिर प्रयास करें।'
            : 'Could not send verification email right now. Please try again shortly.',
        );
        return;
      }
      setCloudOtpActive(true);
      setGeneratedOtp('');
      setOtpInput('');
      setStep('otp');
      setInfoMsg(
        lang === 'hi'
          ? `${cleaned} पर 6-अंकों का वेरिफिकेशन कोड भेजा गया है (10 मिनट में समाप्त होगा)।`
          : `A 6-digit verification code has been emailed to ${cleaned} (expires in 10 min).`,
      );
      return;
    }

    setCloudOtpActive(false);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput('');
    setStep('otp');
    setInfoMsg(
      lang === 'hi'
        ? `लोकल प्रीव्यू कोड (${code}) — क्लाउड सर्वर कनेक्ट न होने पर डेटा इस डिवाइस पर सुरक्षित रहेगा।`
        : `Local preview code: ${code} — saved privately on this device while cloud API wakes up.`,
    );
  }

  async function handleVerifyOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');

    if (cloudOtpActive) {
      setSubmitting(true);
      const res = await verifyCloudEmailCode(email.trim(), otpInput.trim());
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(
          lang === 'hi'
            ? 'गलत या एक्सपायर कोड। कृपया अपना ईमेल जांचें।'
            : 'Invalid or expired code. Please check your email.',
        );
        return;
      }
      authenticateUser({
        mode,
        provider: 'email',
        name: fullName.trim() || undefined,
        email: res.email || email.trim(),
        cloudSynced: true,
      });
      markAutoPromptSeen();
      setOpen(false);
      return;
    }

    if (otpInput.trim() !== generatedOtp) {
      setErrorMsg(
        lang === 'hi'
          ? 'कोड मैच नहीं हुआ। कृपया ऊपर दिखाया गया 6-अंकों का कोड डालें।'
          : 'Incorrect code. Please enter the 6-digit verification code shown above.',
      );
      return;
    }

    authenticateUser({
      mode,
      provider: 'email',
      name: fullName.trim() || undefined,
      email: email.trim(),
      cloudSynced: false,
    });
    markAutoPromptSeen();
    setOpen(false);
  }

  return (
    <div
      className="etn-auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="etn-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="etn-auth-card">
        <div className="etn-auth-top">
          <div>
            <span className="etn-auth-kicker">
              {cloudAuthReady
                ? 'EASYTRACKNOW · EMAIL OTP SIGN-IN'
                : 'EASYTRACKNOW · EMAIL SIGN-IN'}
            </span>
            <h2 id="etn-auth-title" className="etn-auth-title">
              {mode === 'login'
                ? lang === 'hi'
                  ? 'वापस स्वागत है — ईमेल से साइन इन करें'
                  : 'Welcome back — Sign in with Email'
                : lang === 'hi'
                  ? 'अपना EasyTrackNow खाता बनाएँ'
                  : 'Create your EasyTrackNow account'}
            </h2>
          </div>
          <button
            type="button"
            className="etn-auth-close"
            onClick={closeModal}
            aria-label="Close sign in popup"
          >
            ✕
          </button>
        </div>

        <p className="etn-auth-sub">
          {lang === 'hi'
            ? 'अपने ईमेल पर 6-अंकों का OTP मंगाकर सेव्ड ट्रिप्स, डेली मेट्रो रूट और सह-यात्री सिंक करें।'
            : 'Verify with a 6-digit email OTP to sync saved trips, pinned daily commutes, and co-travellers.'}
        </p>

        {/* Sign In / Create Account Switch */}
        <div className="etn-auth-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`etn-auth-mode-tab ${mode === 'login' ? 'etn-auth-mode-tab--active' : ''}`}
            onClick={() => {
              setMode('login');
              setStep('choose');
              setErrorMsg('');
            }}
          >
            {lang === 'hi' ? 'लॉगिन करें' : 'Sign In'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`etn-auth-mode-tab ${mode === 'signup' ? 'etn-auth-mode-tab--active' : ''}`}
            onClick={() => {
              setMode('signup');
              setStep('choose');
              setErrorMsg('');
            }}
          >
            {lang === 'hi' ? 'नया खाता बनाएँ' : 'Create Account'}
          </button>
        </div>

        {step === 'choose' && (
          <form className="etn-auth-form" onSubmit={handleSendOtp}>
            {mode === 'signup' && (
              <label className="etn-auth-field">
                <span>{lang === 'hi' ? 'पूरा नाम' : 'Full Name'}</span>
                <input
                  type="text"
                  className="etn-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label className="etn-auth-field">
              <span>{lang === 'hi' ? 'ईमेल पता' : 'Email Address'}</span>
              <input
                type="email"
                className="etn-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
                required
              />
            </label>

            {errorMsg && <p className="etn-auth-error">{errorMsg}</p>}

            <button
              type="submit"
              className="etn-btn-primary etn-auth-submit"
              disabled={submitting}
            >
              {submitting
                ? lang === 'hi'
                  ? 'OTP भेजा जा रहा है…'
                  : 'Sending verification code…'
                : lang === 'hi'
                  ? 'ईमेल पर 6-अंकों का OTP भेजें'
                  : 'Send 6-Digit Email Code'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form className="etn-auth-form" onSubmit={handleVerifyOtp}>
            {infoMsg && <p className="etn-auth-info">{infoMsg}</p>}
            <label className="etn-auth-field">
              <span>{lang === 'hi' ? '6-अंकों का कोड डालें' : 'Enter 6-Digit Code'}</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="etn-input etn-otp-input"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                autoFocus
                required
              />
            </label>
            {errorMsg && <p className="etn-auth-error">{errorMsg}</p>}
            <div className="etn-auth-otp-actions">
              <button
                type="button"
                className="etn-map-ctrl-btn"
                onClick={() => {
                  setStep('choose');
                  setErrorMsg('');
                }}
              >
                ← Back
              </button>
              <button
                type="submit"
                className="etn-btn-primary"
                style={{ flex: 1 }}
                disabled={submitting}
              >
                {submitting
                  ? lang === 'hi'
                    ? 'जाँच हो रही है…'
                    : 'Verifying…'
                  : mode === 'signup'
                    ? lang === 'hi'
                      ? 'वेरिफाई करें और खाता बनाएँ'
                      : 'Verify & Create Account'
                    : lang === 'hi'
                      ? 'वेरिफाई करें और लॉगिन करें'
                      : 'Verify & Sign In'}
              </button>
            </div>
          </form>
        )}

        <div className="etn-auth-footer">
          <p style={{ fontSize: '0.78rem', opacity: 0.85, marginBottom: '0.5rem', textAlign: 'center' }}>
            {lang === 'hi' ? 'जारी रखकर आप हमारी ' : 'By continuing, you agree to our '}
            <Link href="/terms" onClick={closeModal} className="etn-section-link">
              {lang === 'hi' ? 'शर्तों' : 'Terms'}
            </Link>
            {lang === 'hi' ? ' और ' : ' & '}
            <Link href="/privacy" onClick={closeModal} className="etn-section-link">
              {lang === 'hi' ? 'DPDP प्राइवेसी पॉलिसी' : 'DPDP Privacy Policy'}
            </Link>
            {lang === 'hi' ? ' से सहमत होते हैं।' : '.'}
          </p>
          <button type="button" className="etn-auth-guest-btn" onClick={closeModal}>
            {lang === 'hi' ? 'अभी स्किप करें (Guest के रूप में देखें)' : 'Continue as Guest for now'}
          </button>
        </div>
      </div>
    </div>
  );
}
