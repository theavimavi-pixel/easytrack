// Home page: the trust-label legend. Text is always set with textContent (never innerHTML).
import { LABEL_TEXT, badge } from '/ui/ui.js';

const MEANING = {
  VERIFIED_LIVE_GPS: 'A live GPS fix from the vehicle or its operator, with a stated accuracy.',
  OFFICIAL_API: 'Reported by an official data service.',
  OPERATOR_REPORTED: 'Reported by the transport operator.',
  THIRD_PARTY_CROWDSOURCED: 'From a third party, often built from many travellers’ phones. Treat it as an estimate.',
  SCHEDULED: 'Taken from the timetable. Not a live position.',
  PREDICTED: 'Computed by a model. Never shown as live.',
  DATA_UNAVAILABLE: 'We have no data we can trust right now.',
};

const legend = document.getElementById('legend');
for (const label of Object.keys(LABEL_TEXT)) {
  const li = document.createElement('li');
  const p = document.createElement('p');
  p.textContent = MEANING[label] ?? '';
  li.append(badge(label, { confidence: null }), p);
  legend.append(li);
}
