'use client';

export type AuthProvider = 'mobile' | 'email' | 'google';

export interface EasyUserProfile {
  id: string;
  name: string;
  email: string;
  mobile: string;
  countryCode: string;
  provider: AuthProvider;
  verified: boolean;
  cloudSynced?: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export interface CloudAuthStatus {
  cloudAuthConfigured: boolean;
  emailProvider: string | null;
}

export interface CoTraveller {
  id: string;
  name: string;
  age: number;
  relation: string;
  seatPref: 'Lower Berth' | 'Window' | 'Aisle' | 'No Preference';
}

export interface PinnedCommute {
  mode: 'Metro' | 'Train' | 'Bus';
  from: string;
  to: string;
  networkLabel: string;
  href: string;
}

export interface BookingReference {
  id: string;
  type: 'Flight' | 'Train' | 'Hotel' | 'Bus';
  title: string;
  refCode: string;
  travelDate: string;
  partner: string;
}

const SESSION_KEY = 'etn_user_session_v2';
const ACCOUNTS_KEY = 'etn_user_accounts_v2';
const PROMPT_SEEN_KEY = 'etn_auth_prompt_seen_v1';
export const COTRAVELLERS_KEY = 'etn_cotravellers_v1';
export const COMMUTE_KEY = 'etn_daily_commute_v1';
export const BOOKINGS_KEY = 'etn_booking_refs_v1';

export const AUTH_CHANGE_EVENT = 'etn-auth-change';
export const AUTH_MODAL_EVENT = 'etn-open-auth-modal';

export function getCurrentUser(): EasyUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EasyUserProfile;
    return parsed && parsed.id ? parsed : null;
  } catch {
    return null;
  }
}

export function getStoredAccounts(): EasyUserProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as EasyUserProfile[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAccounts(list: EasyUserProfile[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function saveCurrentUser(user: EasyUserProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT, { detail: user }));
}

export function authenticateUser(params: {
  mode: 'login' | 'signup';
  provider: AuthProvider;
  name?: string;
  email?: string;
  mobile?: string;
  countryCode?: string;
  cloudSynced?: boolean;
}): { user: EasyUserProfile; isNew: boolean } {
  const accounts = getStoredAccounts();
  const normEmail = (params.email ?? '').trim().toLowerCase();
  const normMobile = (params.mobile ?? '').replace(/\D/g, '');
  const cc = params.countryCode ?? '+91';

  const existingIdx = accounts.findIndex(
    (a) =>
      (normEmail && a.email.toLowerCase() === normEmail) ||
      (normMobile && a.mobile.replace(/\D/g, '') === normMobile),
  );

  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    const existing = accounts[existingIdx]!;
    const updated: EasyUserProfile = {
      ...existing,
      name: params.name?.trim() || existing.name,
      email: normEmail || existing.email,
      mobile: normMobile || existing.mobile,
      countryCode: cc || existing.countryCode,
      provider: params.provider,
      verified: true,
      cloudSynced: params.cloudSynced ?? existing.cloudSynced ?? false,
      lastLoginAt: now,
    };
    accounts[existingIdx] = updated;
    saveAccounts(accounts);
    saveCurrentUser(updated);
    return { user: updated, isNew: false };
  }

  const derivedName =
    params.name?.trim() ||
    (normEmail ? normEmail.split('@')[0]!.replace(/[._-]+/g, ' ') : `Traveler ${normMobile.slice(-4) || 'ETN'}`);

  const formattedName = derivedName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const fresh: EasyUserProfile = {
    id: `etn_${Date.now().toString(36)}`,
    name: formattedName || 'EasyTrackNow Traveler',
    email: normEmail,
    mobile: normMobile,
    countryCode: cc,
    provider: params.provider,
    verified: true,
    cloudSynced: params.cloudSynced ?? false,
    createdAt: now,
    lastLoginAt: now,
  };

  accounts.unshift(fresh);
  saveAccounts(accounts);
  saveCurrentUser(fresh);
  return { user: fresh, isNew: true };
}

export function updateUserProfile(
  patch: Partial<Pick<EasyUserProfile, 'name' | 'email' | 'mobile' | 'countryCode'>>,
) {
  const current = getCurrentUser();
  if (!current) return null;
  const updated: EasyUserProfile = {
    ...current,
    ...patch,
  };
  const accounts = getStoredAccounts();
  const idx = accounts.findIndex((a) => a.id === current.id);
  if (idx >= 0) {
    accounts[idx] = updated;
    saveAccounts(accounts);
  }
  saveCurrentUser(updated);
  return updated;
}

export function logoutUser() {
  saveCurrentUser(null);
}

export function openAuthModal(mode: 'login' | 'signup' = 'login') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTH_MODAL_EVENT, { detail: { mode } }));
}

export function hasSeenAutoPrompt(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(PROMPT_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markAutoPromptSeen() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PROMPT_SEEN_KEY, '1');
  } catch {
    // ignore
  }
}

export async function fetchCloudAuthStatus(): Promise<CloudAuthStatus> {
  try {
    const res = await fetch('/api/account/status', { cache: 'no-store' });
    if (!res.ok) return { cloudAuthConfigured: false, emailProvider: null };
    const data = (await res.json()) as { cloudAuthConfigured?: boolean; emailProvider?: string | null };
    return {
      cloudAuthConfigured: data.cloudAuthConfigured === true,
      emailProvider: data.emailProvider ?? null,
    };
  } catch {
    return { cloudAuthConfigured: false, emailProvider: null };
  }
}

export async function requestCloudEmailCode(email: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/account/request-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error || 'request_failed' };
  } catch {
    return { ok: false, error: 'network_error' };
  }
}

export async function verifyCloudEmailCode(
  email: string,
  code: string,
): Promise<{ ok: boolean; email?: string; error?: string }> {
  try {
    const res = await fetch('/api/account/verify-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      user?: { email?: string };
      error?: string;
    };
    if (res.ok && data.ok) return { ok: true, email: data.user?.email || email };
    return { ok: false, error: data.error || 'invalid_code' };
  } catch {
    return { ok: false, error: 'network_error' };
  }
}

export async function pushCloudVault(
  vault: Record<string, unknown>,
): Promise<{ ok: boolean; updatedAt?: string }> {
  try {
    const res = await fetch('/api/account/sync', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(vault),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json().catch(() => ({}))) as { updatedAt?: string };
    return { ok: true, updatedAt: data.updatedAt };
  } catch {
    return { ok: false };
  }
}

export async function pullCloudVault(): Promise<{
  ok: boolean;
  vault?: Record<string, unknown> | null;
}> {
  try {
    const res = await fetch('/api/account/sync', { cache: 'no-store' });
    if (!res.ok) return { ok: false };
    const data = (await res.json().catch(() => ({}))) as {
      vault?: Record<string, unknown> | null;
    };
    return { ok: true, vault: data.vault ?? null };
  } catch {
    return { ok: false };
  }
}

export async function signOutCloud(): Promise<void> {
  try {
    await fetch('/api/account/sign-out', { method: 'POST' });
  } catch {
    // ignore network failure on sign out
  }
  logoutUser();
}

export async function deleteCloudAccount(): Promise<{ ok: boolean }> {
  try {
    const res = await fetch('/api/account/delete-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: 'DELETE' }),
    });
    if (res.ok) {
      logoutUser();
      return { ok: true };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}
