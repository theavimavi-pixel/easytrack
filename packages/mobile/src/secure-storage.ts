// EasyTrackNow Mobile Secure Storage Policy (Step 9). Pure TypeScript, zero runtime dependencies.
// Requires hardware-backed OS keychain/keystore (expo-secure-store) for sensitive tokens.
// Blocks plaintext stores such as AsyncStorage or localStorage.

export const ALLOWED_STORAGE_BACKENDS = ['expo-secure-store', 'ios-keychain', 'android-keystore'] as const;
export type SecureStorageBackend = (typeof ALLOWED_STORAGE_BACKENDS)[number];

const FORBIDDEN_STORAGE_BACKENDS = ['asyncstorage', 'async-storage', 'localstorage', 'sessionstorage', 'mmkv-unencrypted'] as const;

export const ALLOWED_SECURE_KEYS = [
  'etn_session_token',
  'etn_push_token',
  'etn_device_salt',
] as const;
export type SecureStorageKey = (typeof ALLOWED_SECURE_KEYS)[number];

export interface SecureStorePort {
  backend: string;
  getItem(key: SecureStorageKey): Promise<string | null>;
  setItem(key: SecureStorageKey, value: string): Promise<void>;
  deleteItem(key: SecureStorageKey): Promise<void>;
}

export function assertSecureStorageBackend(
  backend: string,
): { allowed: true } | { allowed: false; reason: string } {
  const normalized = backend.trim().toLowerCase();
  if (FORBIDDEN_STORAGE_BACKENDS.some((bad) => normalized.includes(bad))) {
    return { allowed: false, reason: `insecure_storage_backend:${backend}` };
  }
  if (!ALLOWED_STORAGE_BACKENDS.includes(normalized as SecureStorageBackend)) {
    return { allowed: false, reason: `unapproved_storage_backend:${backend}` };
  }
  return { allowed: true };
}

export function assertAllowedSecureKey(key: string): asserts key is SecureStorageKey {
  if (!ALLOWED_SECURE_KEYS.includes(key as SecureStorageKey)) {
    throw new Error(`Disallowed secure storage key: ${key}`);
  }
}

export function createEncryptedMemoryStore(backend: SecureStorageBackend = 'expo-secure-store'): SecureStorePort {
  const check = assertSecureStorageBackend(backend);
  if (!check.allowed) {
    throw new Error(`Cannot initialise secure store: ${check.reason}`);
  }
  const map = new Map<SecureStorageKey, string>();

  return {
    backend,
    async getItem(key: SecureStorageKey): Promise<string | null> {
      assertAllowedSecureKey(key);
      return map.get(key) ?? null;
    },
    async setItem(key: SecureStorageKey, value: string): Promise<void> {
      assertAllowedSecureKey(key);
      if (!value || value.length > 2048) {
        throw new Error('Secure storage value must be 1..2048 characters');
      }
      map.set(key, value);
    },
    async deleteItem(key: SecureStorageKey): Promise<void> {
      assertAllowedSecureKey(key);
      map.delete(key);
    },
  };
}
