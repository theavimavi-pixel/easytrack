// Production entrypoint for Render (and any Node 22+ container host).
// Never imports dev-stack.ts or simulated providers; binds 0.0.0.0 on process.env.PORT.
import { createApp } from './app.ts';
import { createAccounts } from './accounts.ts';
import { createBookingApi } from './booking-api.ts';
import { createAuth } from '../../../packages/identity/src/auth.ts';
import { resolveSendCode } from '../../../packages/identity/src/email-provider.ts';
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

// Wire real passwordless Email OTP Cloud Auth automatically when AUTH_SECRET + email provider env vars are configured.
let accounts: ReturnType<typeof createAccounts> | undefined;
const authSecret = (process.env.AUTH_SECRET ?? '').trim();
const emailProvider = (process.env.ETN_EMAIL_PROVIDER ?? '').trim();
if (authSecret.length >= 16 && (emailProvider === 'resend' || emailProvider === 'webhook')) {
  try {
    const sendCode = resolveSendCode({ dev: false, env: process.env });
    const auth = createAuth({ secret: authSecret, sendCode });
    const adminEmails = (process.env.ETN_ADMIN_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim())
      .filter(Boolean);
    accounts = createAccounts({
      auth,
      adminEmails,
      requireAdminMfa: true,
      secureCookies: process.env.NODE_ENV === 'production',
      emailProvider,
      clientIp: (req) => {
        const fwd = req.headers['x-forwarded-for'];
        if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0]!.trim();
        return req.socket.remoteAddress ?? 'unknown';
      },
    });
    console.log(`[auth] Cloud Email OTP & Account Sync active (provider: ${emailProvider})`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'misconfigured';
    console.warn(`[auth] Cloud Auth skipped (${msg}). Running in stateless public API mode.`);
  }
} else {
  console.log(
    '[auth] Cloud Email OTP awaiting env vars (ETN_EMAIL_PROVIDER=resend, ETN_EMAIL_API_KEY, ETN_EMAIL_FROM).',
  );
}

const app = createApp({
  accounts,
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
