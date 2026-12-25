// Production entrypoint for Render (and any Node 22+ container host).
// Never imports dev-stack.ts or simulated providers; binds 0.0.0.0 on process.env.PORT.
import { createApp } from './app.ts';
import { createBookingApi } from './booking-api.ts';
import { OFFICIAL_METRO_NETWORKS, OFFICIAL_METRO_FARES } from '../../../packages/metro/data/catalogue.ts';

const port = Number(process.env.PORT ?? 10000);
const host = '0.0.0.0';

const booking = createBookingApi({
  policy: {
    companyRegistered: process.env.ETN_COMPANY_REGISTERED === 'true',
    ondcParticipantApproved: process.env.ETN_ONDC_PARTICIPANT_APPROVED === 'true',
    irctcAuthorisedPartner: process.env.ETN_IRCTC_AUTHORISED_PARTNER === 'true',
  },
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
});

const allowedOrigins = (process.env.ETN_ALLOWED_ORIGIN ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const app = createApp({
  booking,
  allowedOrigins,
  metro: {
    networks: OFFICIAL_METRO_NETWORKS,
    fareTables: OFFICIAL_METRO_FARES,
  },
});

app.server.listen(port, host, () => {
  console.log(
    `EasyTrackNow API listening on http://${host}:${port} (${OFFICIAL_METRO_NETWORKS.length} official metro networks loaded)`,
  );
});
