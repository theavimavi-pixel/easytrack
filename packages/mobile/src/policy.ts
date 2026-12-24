// EasyTrackNow Mobile Policy Guards (Step 9). Pure TypeScript, zero runtime dependencies.
// Enforces: native-only UI (no WebView wrappers), DPDP single-shot location privacy,
// and faithful Trust Contract badge rendering on mobile clients.

import { isLive, type Label } from '../../contracts/src/trust.ts';

const FORBIDDEN_WEBVIEW_TOKENS = [
  'webview',
  'react-native-webview',
  'wkwebview',
  'android.webkit.webview',
  'iframe',
] as const;

const FORBIDDEN_BACKGROUND_LOCATION_PERMISSIONS = [
  'ACCESS_BACKGROUND_LOCATION',
  'NSLocationAlwaysUsageDescription',
  'NSLocationAlwaysAndWhenInUseUsageDescription',
  'always',
  'background',
] as const;

export interface MobileScreenConfig {
  name: string;
  renderer: string;
  dependencies?: readonly string[];
}

export function assertNativeOnlyScreen(config: MobileScreenConfig): { allowed: true } | { allowed: false; reason: string } {
  const haystack = [config.name, config.renderer, ...(config.dependencies ?? [])].join(' ').toLowerCase();
  for (const token of FORBIDDEN_WEBVIEW_TOKENS) {
    if (haystack.includes(token)) {
      return { allowed: false, reason: `webview_wrapper_forbidden:${token}` };
    }
  }
  return { allowed: true };
}

export interface LocationPermissionRequest {
  mode: 'single_shot_tap' | 'foreground_watch' | 'background' | 'always';
  permissions: readonly string[];
  uploadToServer: boolean;
}

export function assertSingleShotLocation(
  req: LocationPermissionRequest,
): { allowed: true } | { allowed: false; reason: string } {
  if (req.mode !== 'single_shot_tap') {
    return { allowed: false, reason: 'only_single_shot_tap_location_allowed' };
  }
  if (req.uploadToServer) {
    return { allowed: false, reason: 'location_must_stay_on_device' };
  }
  for (const perm of req.permissions) {
    const normalized = perm.toLowerCase();
    for (const forbidden of FORBIDDEN_BACKGROUND_LOCATION_PERMISSIONS) {
      if (normalized === forbidden.toLowerCase()) {
        return { allowed: false, reason: `background_location_permission_forbidden:${perm}` };
      }
    }
  }
  return { allowed: true };
}

export interface MobileTrustBadge {
  label: Label;
  displayText: string;
  isLiveClaim: boolean;
  showCoordinates: boolean;
}

export function formatTrustBadge(label: Label, opts: { stale?: boolean } = {}): MobileTrustBadge {
  // Stale data must immediately lose its live claim on mobile UI.
  const effectiveLive = isLive(label) && !opts.stale;

  if (label === 'DATA_UNAVAILABLE') {
    return {
      label,
      displayText: 'Data unavailable',
      isLiveClaim: false,
      showCoordinates: false,
    };
  }
  if (label === 'SCHEDULED') {
    return {
      label,
      displayText: 'Scheduled timetable',
      isLiveClaim: false,
      showCoordinates: false,
    };
  }
  if (label === 'PREDICTED') {
    return {
      label,
      displayText: 'Predicted estimate',
      isLiveClaim: false,
      showCoordinates: false,
    };
  }

  const baseText: Record<Exclude<Label, 'DATA_UNAVAILABLE' | 'SCHEDULED' | 'PREDICTED'>, string> = {
    VERIFIED_LIVE_GPS: 'Verified live GPS',
    OFFICIAL_API: 'Official API',
    OPERATOR_REPORTED: 'Operator reported',
    THIRD_PARTY_CROWDSOURCED: 'Third-party crowdsourced',
  };

  return {
    label,
    displayText: opts.stale ? `${baseText[label]} (stale)` : baseText[label],
    isLiveClaim: effectiveLive,
    showCoordinates: true,
  };
}
