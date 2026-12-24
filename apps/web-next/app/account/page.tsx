export default function AccountPage() {
  return (
    <section>
      <h1>Account &amp; Privacy (DPDP)</h1>
      <p>
        Personal preferences remain on-device until you explicitly sign in with an email magic link.
        Authenticated accounts support full data export (<code>GET /v1/auth/export</code>) and erasure
        (<code>POST /v1/auth/delete</code>).
      </p>
      <p style={{ marginTop: '0.75rem' }}>
        Single-shot location taps are processed locally and are never sent to or stored on our servers.
      </p>
    </section>
  );
}
