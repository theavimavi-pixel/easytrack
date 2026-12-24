// NestJS on Fastify development entrypoint (simulated providers through provider hub, localhost only).
import { randomBytes } from 'node:crypto';
import { createAuth } from '../../../packages/identity/src/auth.ts';
import { resolveSendCode } from '../../../packages/identity/src/email-provider.ts';
import { createHub } from '../../../packages/providers/src/hub.ts';
import { createAccounts } from '../../api/src/accounts.ts';
import { DEMO_LIMITS, devProviders, TARGETS } from '../../api/src/dev-stack.ts';
import { createPoller } from '../../api/src/live.ts';
import { createNestApi } from './nest-app.ts';

const dev = process.env.NODE_ENV !== 'production';
const now = Date.now;
const hub = createHub({ providers: devProviders(now), now, allowSimulated: dev });
const sendCode = resolveSendCode({ dev });
const secret = process.env.AUTH_SECRET ?? randomBytes(32).toString('hex');
const auth = createAuth({ secret, sendCode, now });
const adminEmails = (process.env.ETN_ADMIN_EMAILS ?? 'admin@example.test').split(',');
const accounts = createAccounts({
  auth,
  adminEmails,
  dev,
  secureCookies: !dev,
  requireAdminMfa: !dev,
  now,
});

const { app, ingest } = await createNestApi({ now, limits: DEMO_LIMITS, hub, accounts });
const poller = createPoller({ hub, ingest, targets: () => TARGETS, use: 'display_own_app' });
await poller.tick();
poller.start(2000);

const port = Number(process.env.PORT ?? 3001);
await app.listen(port, '127.0.0.1');
console.log(`EasyTrackNow NestJS/Fastify API: http://127.0.0.1:${port}`);
