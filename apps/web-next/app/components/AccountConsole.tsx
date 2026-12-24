'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';

export function AccountConsole() {
  const [email, setEmail] = useState('');
  const [signInNotice, setSignInNotice] = useState<string | null>(null);
  const [delayAlerts, setDelayAlerts] = useState(false);
  const [serviceAlerts, setServiceAlerts] = useState(true);
  const [tapLocationOnly, setTapLocationOnly] = useState(true);

  function handleSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setSignInNotice('Please enter a valid email address.');
      return;
    }
    setSignInNotice(
      `Sign-in link preview ready for ${cleaned}. Passwordless email login activates once live mail delivery is connected.`,
    );
  }

  return (
    <div className="etn-split-workspace">
      <div className="etn-stack-col">
        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Sign In to Sync Your Trips</h2>
              <p>Optional — save favourite routes across devices with a one-time email code.</p>
            </div>
            <span className="etn-pill etn-pill--live">Passwordless</span>
          </div>
          <form className="etn-inline-form" onSubmit={handleSignIn}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-label="Email address"
              className="etn-input"
            />
            <button type="submit" className="etn-btn-primary">
              Continue with Email
            </button>
          </form>
          {signInNotice && <p className="etn-inline-notice">{signInNotice}</p>}
        </section>

        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Saved Routes &amp; Quick Access</h2>
              <p>Stored privately on this device until you choose to sign in.</p>
            </div>
          </div>
          <ul className="etn-result-list">
            <li>
              <Link href="/metro/kochi/route?from=aluva&to=mg-road" className="etn-result-link">
                <strong>Aluva → M. G. Road</strong>
                <span>Kochi Metro · Line 1 · Direct route</span>
              </Link>
            </li>
            <li>
              <Link href="/rail?train=12951" className="etn-result-link">
                <strong>12951 — Mumbai Rajdhani Express</strong>
                <span>Mumbai Central → New Delhi · Saved train</span>
              </Link>
            </li>
          </ul>
        </section>
      </div>

      <div className="etn-stack-col">
        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Trip Alerts &amp; Preferences</h2>
              <p>Control notifications and location access anytime.</p>
            </div>
          </div>

          <div className="etn-toggle-list">
            <label className="etn-toggle-row">
              <div>
                <strong>Train &amp; Route Delay Alerts</strong>
                <span>Receive opt-in alerts when a tracked trip is delayed.</span>
              </div>
              <input
                type="checkbox"
                checked={delayAlerts}
                onChange={(e) => setDelayAlerts(e.target.checked)}
              />
            </label>

            <label className="etn-toggle-row">
              <div>
                <strong>Metro Service Advisories</strong>
                <span>Show important line updates on your dashboard.</span>
              </div>
              <input
                type="checkbox"
                checked={serviceAlerts}
                onChange={(e) => setServiceAlerts(e.target.checked)}
              />
            </label>

            <label className="etn-toggle-row">
              <div>
                <strong>Location Only When You Tap</strong>
                <span>Never track in the background — used only to find nearest stations.</span>
              </div>
              <input
                type="checkbox"
                checked={tapLocationOnly}
                onChange={(e) => setTapLocationOnly(e.target.checked)}
              />
            </label>
          </div>
        </section>

        <section className="etn-panel-card">
          <div className="etn-panel-head">
            <div>
              <h2>Privacy &amp; Your Data</h2>
              <p>Simple, transparent control over your account data.</p>
            </div>
          </div>
          <div className="etn-data-actions">
            <button
              type="button"
              className="etn-btn-sm"
              onClick={() =>
                setSignInNotice('Sign in first to download a copy of your synced account data.')
              }
            >
              Download My Data
            </button>
            <button
              type="button"
              className="etn-btn-sm etn-btn-sm--danger"
              onClick={() =>
                setSignInNotice('Sign in first to permanently delete your synced account.')
              }
            >
              Delete Account
            </button>
          </div>
          <p className="etn-privacy-footnote">
            We never sell your location data or show pop-up ads. Unauthenticated preferences stay
            only in your browser.
          </p>
        </section>
      </div>
    </div>
  );
}
