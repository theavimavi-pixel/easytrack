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
  type AuthProvider,
} from './auth-store';
import { useAppLang } from './LanguageToggle';

type Step = 'choose' | 'otp' | 'google';

export function AuthModal() {
  const [lang] = useAppLang();
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [method, setMethod] = useState<AuthProvider>('mobile');
  const [step, setStep] = useState<Step>('choose');

  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [gmail, setGmail] = useState('');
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
      setErrorMsg(lang === 'hi' ? 'कृपया अपना पूरा नाम लिखें।' : 'Please enter your full name to create an account.');
      return;
    }

    if (method === 'mobile') {
      const digits = mobile.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 12) {
        setErrorMsg(lang === 'hi' ? 'कृपया सही 10-अंकों का मोबाइल नंबर डालें।' : 'Please enter a valid 10-digit mobile number.');
        return;
      }
    } else if (method === 'email') {
      const cleaned = email.trim();
      if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
        setErrorMsg(lang === 'hi' ? 'कृपया सही ईमेल पता डालें।' : 'Please enter a valid email address.');
        return;
      }
      if (cloudAuthReady) {
        setSubmitting(true);
        const res = await requestCloudEmailCode(cleaned);
        setSubmitting(false);
        if (!res.ok) {
          setErrorMsg(
            lang === 'hi'
              ? 'क्लाउड OTP भेजने में दिक्कत आई। कृपया थोड़ी देर बाद फिर प्रयास करें।'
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
            ? `${cleaned} पर 6-अंकों का असली वेरिफिकेशन कोड भेजा गया है (10 मिनट में समाप्त होगा)।`
            : `A 6-digit verification code has been emailed to ${cleaned} (expires in 10 min).`,
        );
        return;
      }
    }

    setCloudOtpActive(false);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput('');
    setStep('otp');
    setInfoMsg(
      lang === 'hi'
        ? `लोकल प्रीव्यू कोड (${code}) — अभी डेटा केवल आपके डिवाइस पर सेव होगा; क्लाउड ईमेल OTP सेटअप होते ही लाइव सिंक शुरू हो जाएगा।`
        : `Local preview code: ${code} — saved on this device until Cloud Email OTP is enabled.`,
    );
  }

  async function handleVerifyOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');
    if (cloudOtpActive && method === 'email') {
      setSubmitting(true);
      const res = await verifyCloudEmailCode(email.trim(), otpInput.trim());
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(lang === 'hi' ? 'गलत या एक्सपायर कोड। कृपया अपना ईमेल जांचें।' : 'Invalid or expired code. Please check your email.');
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
      setErrorMsg(lang === 'hi' ? 'कोड मैच नहीं हुआ। कृपया ऊपर दिखाया गया 6-अंकों का कोड डालें।' : 'Incorrect code. Please enter the 6-digit verification code shown above.');
      return;
    }
    authenticateUser({
      mode,
      provider: method,
      name: fullName.trim() || undefined,
      email: method === 'email' ? email.trim() : undefined,
      mobile: method === 'mobile' ? mobile.replace(/\D/g, '') : undefined,
      countryCode,
      cloudSynced: false,
    });
    markAutoPromptSeen();
    setOpen(false);
  }

  function handleGoogleContinue(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');
    const cleaned = gmail.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg(lang === 'hi' ? 'कृपया अपना Gmail / Google ईमेल पता डालें।' : 'Please enter your Gmail or Google Workspace email.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMsg(lang === 'hi' ? 'कृपया अपना नाम लिखें।' : 'Please enter your name.');
      return;
    }
    authenticateUser({
      mode,
      provider: 'google',
      name: fullName.trim() || undefined,
      email: cleaned,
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
              {cloudAuthReady && method === 'email'
                ? 'EASYTRACKNOW · CLOUD EMAIL OTP'
                : 'EASYTRACKNOW · LOCAL DEVICE PREVIEW'}
            </span>
            <h2 id="etn-auth-title" className="etn-auth-title">
              {mode === 'login'
                ? lang === 'hi'
                  ? 'वापस स्वागत है — साइन इन करें'
                  : 'Welcome back — Sign in'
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
            ? 'अपने सेव किए गए ट्रिप्स, डेली मेट्रो रूट और सह-यात्री इस डिवाइस पर सुरक्षित रखें (क्लाउड सिंक जल्द)।'
            : 'Save trips, pinned daily commutes, and co-travellers privately on this device (Cloud Sync coming soon).'}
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
          <>
            {/* Google / Gmail 1-Tap Button */}
            <button
              type="button"
              className="etn-google-btn"
              onClick={() => {
                setMethod('google');
                setStep('google');
                setErrorMsg('');
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.57-5.15 3.57-8.82z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"/>
                <path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1z"/>
                <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"/>
              </svg>
              <span>
                {mode === 'login'
                  ? lang === 'hi'
                    ? 'Google / Gmail से जारी रखें'
                    : 'Continue with Google / Gmail'
                  : lang === 'hi'
                    ? 'Google / Gmail से नया खाता बनाएँ'
                    : 'Sign up with Google / Gmail'}
              </span>
            </button>

            <div className="etn-auth-divider">
              <span>{lang === 'hi' ? 'या मोबाइल / ईमेल से' : 'or with Mobile / Email'}</span>
            </div>

            {/* Mobile vs Email Toggle */}
            <div className="etn-auth-method-row">
              <button
                type="button"
                className={`etn-auth-method-pill ${method === 'mobile' ? 'etn-auth-method-pill--active' : ''}`}
                onClick={() => {
                  setMethod('mobile');
                  setErrorMsg('');
                }}
              >
                {lang === 'hi' ? 'मोबाइल OTP' : 'Mobile Number'}
              </button>
              <button
                type="button"
                className={`etn-auth-method-pill ${method === 'email' ? 'etn-auth-method-pill--active' : ''}`}
                onClick={() => {
                  setMethod('email');
                  setErrorMsg('');
                }}
              >
                {lang === 'hi' ? 'ईमेल OTP' : 'Email Address'}
              </button>
            </div>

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

              {method === 'mobile' ? (
                <label className="etn-auth-field">
                  <span>{lang === 'hi' ? 'मोबाइल नंबर' : 'Mobile Number'}</span>
                  <div className="etn-phone-row">
                    <select
                      className="etn-input etn-cc-select"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      aria-label="Country code"
                    >
                      <option value="+91">+91 IN</option>
                      <option value="+1">+1 US</option>
                      <option value="+44">+44 UK</option>
                      <option value="+971">+971 AE</option>
                      <option value="+65">+65 SG</option>
                    </select>
                    <input
                      type="tel"
                      inputMode="numeric"
                      className="etn-input"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="98765 43210"
                      autoComplete="tel-national"
                      required
                    />
                  </div>
                </label>
              ) : (
                <label className="etn-auth-field">
                  <span>{lang === 'hi' ? 'ईमेल पता' : 'Email Address'}</span>
                  <input
                    type="email"
                    className="etn-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </label>
              )}

              {errorMsg && <p className="etn-auth-error">{errorMsg}</p>}

              <button type="submit" className="etn-btn-primary etn-auth-submit">
                {lang === 'hi' ? '6-अंकों का OTP भेजें' : 'Send 6-Digit Verification Code'}
              </button>
            </form>
          </>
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
              <button type="submit" className="etn-btn-primary" style={{ flex: 1 }}>
                {mode === 'signup'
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

        {step === 'google' && (
          <form className="etn-auth-form" onSubmit={handleGoogleContinue}>
            <p className="etn-auth-info">
              {lang === 'hi'
                ? 'अपने Gmail पते से तुरंत साइन इन करें (Google OAuth कनेक्ट होने पर 1-क्लिक हो जाएगा)।'
                : 'Enter your Gmail address to sign in instantly and sync your EasyTrackNow dashboard.'}
            </p>
            {mode === 'signup' && (
              <label className="etn-auth-field">
                <span>{lang === 'hi' ? 'आपका नाम' : 'Your Name'}</span>
                <input
                  type="text"
                  className="etn-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Deepanshu Mavi"
                  required
                />
              </label>
            )}
            <label className="etn-auth-field">
              <span>{lang === 'hi' ? 'Gmail पता' : 'Gmail Address'}</span>
              <input
                type="email"
                className="etn-input"
                value={gmail}
                onChange={(e) => setGmail(e.target.value)}
                placeholder="yourname@gmail.com"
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
              <button type="submit" className="etn-btn-primary" style={{ flex: 1 }}>
                {lang === 'hi' ? 'Gmail से जारी रखें' : 'Continue with Gmail'}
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
