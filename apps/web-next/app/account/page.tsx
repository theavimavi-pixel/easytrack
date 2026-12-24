export default function AccountPage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--account">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">ACCOUNT &amp; DPDP PRIVACY CONTROLS</span>
          <span className="etn-trust-badge etn-trust-badge--gps">ON-DEVICE BY DEFAULT</span>
        </div>
        <h1>Privacy, Consent &amp; Data Rights</h1>
        <p className="etn-mode-banner-sub">
          Personal routes, saved stations, and recent searches stay strictly on your device until
          you explicitly sign in with an email magic link. Zero background tracking.
        </p>
      </section>

      <div className="etn-account-grid">
        <article className="etn-panel-card">
          <span className="etn-pill etn-pill--live">Active Default</span>
          <h2>On-Device Storage Only</h2>
          <p className="etn-card-copy">
            No account is required to plan Metro routes, inspect Railways schedules, or test the
            Live Trust Radar. Preferences remain in local browser storage or OS Keychain/Keystore
            on mobile.
          </p>
        </article>

        <article className="etn-panel-card">
          <span className="etn-pill etn-pill--live">Hard Enforced</span>
          <h2>Single-Shot Location Only</h2>
          <p className="etn-card-copy">
            When you tap &ldquo;Nearest Station&rdquo;, your device calculates distance locally in a
            single foreground read. Coordinates are never uploaded to servers, and background
            location permissions are blocked at manifest level.
          </p>
        </article>

        <article className="etn-panel-card">
          <span className="etn-pill etn-pill--demo">Explicit Opt-In</span>
          <h2>AIS-140 &amp; Push Alerts Consent</h2>
          <p className="etn-card-copy">
            Fleet GPS telemetry (AIS-140) requires explicit, unrevoked owner consent before any
            provider call runs. Push alert topics are strictly opt-in, PII-stripped, and revocable
            at any time.
          </p>
        </article>

        <article className="etn-panel-card">
          <span className="etn-pill etn-pill--gated">Signed-In Accounts</span>
          <h2>DPDP Export, Erasure &amp; MFA</h2>
          <p className="etn-card-copy">
            Authenticated accounts support full data export (<code>GET /v1/auth/export</code>) and
            permanent account deletion (<code>POST /v1/auth/delete</code>). Admin diagnostics require
            TOTP MFA verification.
          </p>
        </article>
      </div>

      <div className="etn-honest-callout">
        <strong>Zero Dark Patterns Guarantee:</strong> EasyTrackNow never sells user location data,
        never runs pop-up ads, and never pre-ticks consent checkboxes.
      </div>
    </div>
  );
}
