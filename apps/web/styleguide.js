import { LABEL_TEXT, badge, showToast } from '/ui/ui.js';

const badges = document.getElementById('badges');
for (const label of Object.keys(LABEL_TEXT)) {
  const p = document.createElement('p');
  p.append(badge(label, { confidence: label === 'DATA_UNAVAILABLE' ? null : 0.95 }));
  badges.append(p);
}
const extra = document.createElement('p');
extra.className = 'etn-row';
extra.append(badge('OFFICIAL_API', { confidence: 0.55, stale: true }), badge('VERIFIED_LIVE_GPS', { confidence: 0.8, simulated: true }));
badges.append(extra);

const card = document.createElement('div');
card.className = 'etn-card etn-t etn-t--THIRD_PARTY_CROWDSOURCED';
const h = document.createElement('h3');
h.textContent = 'Train 12951 is near Vadodara';
const note = document.createElement('p');
note.textContent = 'Position comes from travellers who shared their location. It is not an official feed.';
card.append(h, note, badge('THIRD_PARTY_CROWDSOURCED', { confidence: 0.6 }));
document.getElementById('card').append(card);

document.getElementById('save').addEventListener('click', () => showToast('Journey saved'));
