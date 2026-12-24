import { AccountConsole } from '../components/AccountConsole';

export default function AccountPage() {
  return (
    <div className="etn-page-stack">
      <section className="etn-mode-banner etn-mode-banner--account">
        <div className="etn-mode-banner-top">
          <span className="etn-banner-chip">MY ACCOUNT &amp; TRIPS</span>
        </div>
        <h1>Your Trips, Alerts &amp; Preferences</h1>
        <p className="etn-mode-banner-sub">
          Manage saved routes, turn trip notifications on or off, and control your privacy settings
          in one place.
        </p>
      </section>

      <AccountConsole />
    </div>
  );
}
