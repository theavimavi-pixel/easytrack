export default function GlobalLoading() {
  return (
    <div className="etn-skel-stack" aria-busy="true" aria-label="Loading page">
      <div className="etn-skel-hero" />
      <div className="etn-skel-card" />
      <div className="etn-skel-grid">
        <div className="etn-skel-card" />
        <div className="etn-skel-card" />
      </div>
    </div>
  );
}
