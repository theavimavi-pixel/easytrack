import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertNativeOnlyScreen,
  assertSingleShotLocation,
  formatTrustBadge,
} from '../src/policy.ts';
import {
  assertSecureStorageBackend,
  createEncryptedMemoryStore,
} from '../src/secure-storage.ts';
import {
  buildSanitizedPushPayload,
  createPushRegistrationService,
} from '../src/push.ts';

test('mobile policy: blocks WebView wrappers and allows native screens', () => {
  assert.deepEqual(
    assertNativeOnlyScreen({ name: 'HomeScreen', renderer: 'react-native', dependencies: ['expo-secure-store'] }),
    { allowed: true },
  );
  assert.deepEqual(
    assertNativeOnlyScreen({ name: 'MetroScreen', renderer: 'WebView', dependencies: [] }),
    { allowed: false, reason: 'webview_wrapper_forbidden:webview' },
  );
  assert.deepEqual(
    assertNativeOnlyScreen({ name: 'RailScreen', renderer: 'native', dependencies: ['react-native-webview'] }),
    { allowed: false, reason: 'webview_wrapper_forbidden:webview' },
  );
});

test('mobile privacy: enforces single-shot on-device tap location and blocks background tracking', () => {
  assert.deepEqual(
    assertSingleShotLocation({
      mode: 'single_shot_tap',
      permissions: ['NSLocationWhenInUseUsageDescription', 'ACCESS_FINE_LOCATION'],
      uploadToServer: false,
    }),
    { allowed: true },
  );
  assert.deepEqual(
    assertSingleShotLocation({
      mode: 'background',
      permissions: ['ACCESS_FINE_LOCATION'],
      uploadToServer: false,
    }),
    { allowed: false, reason: 'only_single_shot_tap_location_allowed' },
  );
  assert.deepEqual(
    assertSingleShotLocation({
      mode: 'single_shot_tap',
      permissions: ['ACCESS_BACKGROUND_LOCATION'],
      uploadToServer: false,
    }),
    { allowed: false, reason: 'background_location_permission_forbidden:ACCESS_BACKGROUND_LOCATION' },
  );
  assert.deepEqual(
    assertSingleShotLocation({
      mode: 'single_shot_tap',
      permissions: ['ACCESS_FINE_LOCATION'],
      uploadToServer: true,
    }),
    { allowed: false, reason: 'location_must_stay_on_device' },
  );
});

test('mobile trust badges: never labels scheduled/predicted as live and hides DATA_UNAVAILABLE coordinates', () => {
  const scheduled = formatTrustBadge('SCHEDULED');
  assert.equal(scheduled.isLiveClaim, false);
  assert.equal(scheduled.showCoordinates, false);

  const predicted = formatTrustBadge('PREDICTED');
  assert.equal(predicted.isLiveClaim, false);
  assert.equal(predicted.showCoordinates, false);

  const unavailable = formatTrustBadge('DATA_UNAVAILABLE');
  assert.equal(unavailable.isLiveClaim, false);
  assert.equal(unavailable.showCoordinates, false);

  const liveStale = formatTrustBadge('THIRD_PARTY_CROWDSOURCED', { stale: true });
  assert.equal(liveStale.isLiveClaim, false);
  assert.match(liveStale.displayText, /stale/i);

  const freshOfficial = formatTrustBadge('OFFICIAL_API', { stale: false });
  assert.equal(freshOfficial.isLiveClaim, true);
  assert.equal(freshOfficial.showCoordinates, true);
});

test('mobile secure storage: rejects plaintext stores and enforces allowed key list', async () => {
  assert.deepEqual(assertSecureStorageBackend('expo-secure-store'), { allowed: true });
  assert.deepEqual(assertSecureStorageBackend('AsyncStorage'), {
    allowed: false,
    reason: 'insecure_storage_backend:AsyncStorage',
  });
  assert.deepEqual(assertSecureStorageBackend('localStorage'), {
    allowed: false,
    reason: 'insecure_storage_backend:localStorage',
  });

  const store = createEncryptedMemoryStore('expo-secure-store');
  await store.setItem('etn_session_token', 'sess_opaque_value_1234567890');
  assert.equal(await store.getItem('etn_session_token'), 'sess_opaque_value_1234567890');
  await assert.rejects(() => store.setItem('arbitrary_key' as 'etn_session_token', 'value'));
});

test('mobile push: requires DPDP consent, deduplicates topics, strips PII, and revokes cleanly', async () => {
  const store = createEncryptedMemoryStore('expo-secure-store');
  const push = createPushRegistrationService(store);
  const fakeToken = 'ExponentPushToken[test_device_token_12345678]';

  const denied = await push.register({
    token: fakeToken,
    platform: 'android',
    pushConsentGranted: false,
    consentTimestampMs: Date.now(),
  });
  assert.deepEqual(denied, { ok: false, reason: 'push_consent_required' });

  const registered = await push.register({
    token: fakeToken,
    platform: 'android',
    pushConsentGranted: true,
    consentTimestampMs: Date.now(),
  });
  assert.deepEqual(registered, { ok: true, platform: 'android' });

  const sub1 = await push.subscribe({ topic: 'rail_watched_train', targetId: '12951' });
  const sub2 = await push.subscribe({ topic: 'rail_watched_train', targetId: '12951' });
  assert.deepEqual(sub1, { ok: true, count: 1 });
  assert.deepEqual(sub2, { ok: true, count: 1 });

  const sanitized = buildSanitizedPushPayload({
    title: 'Train 12951 update',
    body: 'Delayed by 10 min (third-party crowdsourced)',
    data: {
      trainNo: '12951',
      trustLabel: 'THIRD_PARTY_CROWDSOURCED',
      email: 'user@example.com',
      otp: '123456',
      lat: 28.6139,
      lon: 77.209,
    },
  });
  assert.deepEqual(sanitized.data, {
    trainNo: '12951',
    trustLabel: 'THIRD_PARTY_CROWDSOURCED',
  });

  await push.revokePushToken();
  assert.equal(await store.getItem('etn_push_token'), null);
  assert.equal(push.listSubscriptions().length, 0);
});
