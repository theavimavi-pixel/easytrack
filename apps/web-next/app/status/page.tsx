export default function StatusPage() {
  return (
    <section>
      <h1>System &amp; Provider Status</h1>
      <p>
        Public health is served at <code>/v1/health</code> (aggregate count only). Detailed per-provider diagnostics
        at <code>/v1/health/providers</code> require an allow-listed admin session with TOTP MFA verified.
      </p>
    </section>
  );
}
