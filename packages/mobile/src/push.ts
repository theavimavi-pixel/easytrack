// EasyTrackNow Push Notification Policy & Registration Service (Step 9).
// Enforces DPDP explicit consent before storing push tokens, strips PII from payloads,
// deduplicates topic subscriptions, and supports instant token revocation.

import type { SecureStorePort } from './secure-storage.ts';

export type MobilePlatform = 'ios' | 'android';

export interface PushRegistrationInput {
  token: string;
  platform: MobilePlatform;
  pushConsentGranted: boolean;
  consentTimestampMs: number;
}

export interface PushSubscription {
  topic: 'metro_alerts' | 'rail_watched_train' | 'service_status';
  targetId: string;
}

export interface SanitizedPushPayload {
  title: string;
  body: string;
  data: Record<string, string>;
}

const SENSITIVE_KEY_PATTERN = /(email|otp|code|totp|token|secret|cookie|authorization|phone|lat|lon|coord|password)/i;

const TOKEN_PATTERN = /^(ExponentPushToken\[[A-Za-z0-9_-]{8,128}\]|[A-Za-z0-9:_-]{20,256})$/;

export function buildSanitizedPushPayload(input: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): SanitizedPushPayload {
  const safeData: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.data ?? {})) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      continue;
    }
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      safeData[k] = String(v).slice(0, 120);
    }
  }
  return {
    title: input.title.slice(0, 80),
    body: input.body.slice(0, 200),
    data: safeData,
  };
}

export function createPushRegistrationService(store: SecureStorePort) {
  const subscriptions = new Map<string, PushSubscription>();
  let activePlatform: MobilePlatform | null = null;

  return {
    async register(
      input: PushRegistrationInput,
    ): Promise<{ ok: true; platform: MobilePlatform } | { ok: false; reason: string }> {
      if (!input.pushConsentGranted) {
        return { ok: false, reason: 'push_consent_required' };
      }
      if (input.platform !== 'ios' && input.platform !== 'android') {
        return { ok: false, reason: 'unsupported_platform' };
      }
      if (!Number.isFinite(input.consentTimestampMs) || input.consentTimestampMs <= 0) {
        return { ok: false, reason: 'invalid_consent_timestamp' };
      }
      if (!TOKEN_PATTERN.test(input.token)) {
        return { ok: false, reason: 'invalid_push_token_format' };
      }
      await store.setItem('etn_push_token', input.token);
      activePlatform = input.platform;
      return { ok: true, platform: input.platform };
    },

    async subscribe(sub: PushSubscription): Promise<{ ok: true; count: number } | { ok: false; reason: string }> {
      const token = await store.getItem('etn_push_token');
      if (!token) {
        return { ok: false, reason: 'push_token_not_registered' };
      }
      const key = `${sub.topic}:${sub.targetId}`;
      subscriptions.set(key, sub);
      return { ok: true, count: subscriptions.size };
    },

    listSubscriptions(): readonly PushSubscription[] {
      return [...subscriptions.values()];
    },

    getActivePlatform(): MobilePlatform | null {
      return activePlatform;
    },

    async revokePushToken(): Promise<void> {
      await store.deleteItem('etn_push_token');
      subscriptions.clear();
      activePlatform = null;
    },
  };
}
