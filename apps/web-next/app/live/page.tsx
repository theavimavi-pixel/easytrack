export default function LivePage() {
  return (
    <section>
      <h1>Live Telemetry</h1>
      <p>
        Live positions stream from <code>/v1/stream</code> and <code>/v1/entities</code> through the Trust Contract.
        Every item displays its provider-assigned label, age in seconds, and whether a live claim is allowed.
      </p>
      <p style={{ marginTop: '0.75rem' }}>
        Scheduled and predicted items are never shown as live, and expired items become{' '}
        <code>DATA_UNAVAILABLE</code> with coordinates withheld.
      </p>
    </section>
  );
}
