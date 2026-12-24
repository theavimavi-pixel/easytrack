// Framework-free UI helpers. All text goes through textContent (never innerHTML).
export const LABEL_TEXT = {
  VERIFIED_LIVE_GPS: 'Verified live GPS', OFFICIAL_API: 'Official API reported', OPERATOR_REPORTED: 'Operator reported',
  THIRD_PARTY_CROWDSOURCED: 'Third-party, crowdsourced', SCHEDULED: 'Scheduled', PREDICTED: 'Predicted', DATA_UNAVAILABLE: 'Data unavailable',
};
/** Confidence 0..1 -> 1..4 meter segments. */
export const confidenceSegments = (c) => (c >= 0.9 ? 4 : c >= 0.7 ? 3 : c >= 0.4 ? 2 : 1);

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export function badge(label, { confidence = null, stale = false, simulated = false } = {}) {
  if (!(label in LABEL_TEXT)) throw new Error(`unknown label: ${label}`);
  const b = el('span', `etn-badge etn-t etn-t--${label}${stale ? ' etn-badge--stale' : ''}`);
  b.append(el('span', '', LABEL_TEXT[label] + (stale ? ', stale' : '') + (simulated ? ', simulated' : '')));
  if (confidence !== null) {
    const m = el('span', 'etn-meter');
    m.dataset.level = String(confidenceSegments(confidence));
    m.setAttribute('aria-hidden', 'true');
    m.append(el('i'), el('i'), el('i'), el('i'));
    b.append(m, el('span', 'etn-sr', `confidence ${Math.round(confidence * 100)} percent`));
  }
  return b;
}

export function showToast(message, { kind = 'info', ms = 5000 } = {}) {
  let host = document.querySelector('.etn-toasts');
  if (!host) {
    host = el('div', 'etn-toasts');
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    document.body.append(host);
  }
  const t = el('div', `etn-toast${kind === 'error' ? ' etn-toast--error' : ''}`);
  if (kind === 'error') t.setAttribute('role', 'alert');
  const close = el('button', '', 'Dismiss');
  close.type = 'button';
  const remove = () => t.remove();
  close.addEventListener('click', remove);
  t.append(el('span', '', message), close);
  host.append(t);
  if (ms > 0) setTimeout(remove, ms);
  return remove;
}
