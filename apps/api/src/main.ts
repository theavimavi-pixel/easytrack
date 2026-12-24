// DEV ONLY entrypoint: simulated providers through the provider hub, 10 s stale limits, localhost only.
import { createDevStack } from './dev-stack.ts';

const { app, poller } = createDevStack();
await poller.tick(); // first data before the first request
poller.start(2000);
const port = Number(process.env.PORT ?? 3000);
app.server.listen(port, '127.0.0.1', () => {
  console.log(`EasyTrackNow dev server: http://127.0.0.1:${port}  (SIMULATED DATA through the provider hub)`);
  console.log(`Sign in at http://127.0.0.1:${port}/account  (codes are printed here; administrators: ETN_ADMIN_EMAILS, default admin@example.test)`);
});
