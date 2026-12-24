// A provider manifest is the contract for one data source on one plan: what its data may be called (Trust Contract),
// how often and how much we may call it, and what its licence lets us do. Code cannot use a provider beyond its manifest.
import { LABELS, METHOD_FOR_LABEL, MODES, isLive } from '../../contracts/src/trust.ts';
import type { Label, Method, Mode } from '../../contracts/src/trust.ts';

export const USES = ['display_own_app', 'store_history', 'b2b_api'] as const;
export type Use = (typeof USES)[number];

export interface LicenceTerms {
  allows: Record<Use, boolean>;
  note: string; // plain-language summary of what the terms say
  evidenceUrl: string; // the provider page the terms were read on
  checkedOn: string; // YYYY-MM-DD
  needsWrittenAgreementFor?: Use[]; // uses that become possible only with a written agreement
}

export interface ProviderManifest {
  id: string; name: string; plan: string;
  modes: Mode[];
  label: Label; method: Method; // must match METHOD_FOR_LABEL; adapters cannot choose their own label
  defaultConfidence: number; // upper bound for this source, 0..1
  priority: number; // lower is tried first
  simulated?: boolean;
  limits: { perMinute: number | null; monthlyCap: number | null; costPerCall: number; unit: 'requests' | 'INR' | 'USD' };
  resilience: { attempts: number; baseDelayMs: number; breakerFailures: number; breakerOpenMs: number };
  licence: LicenceTerms;
}

export function validateManifest(m: ProviderManifest): string[] {
  const e: string[] = [];
  const at = (msg: string) => e.push(`${m.id || '(no id)'}: ${msg}`);
  if (!/^[a-z0-9-]+$/.test(m.id)) at('id must be lowercase letters, digits and hyphens');
  if (m.modes.length === 0 || m.modes.some((x) => !MODES.includes(x))) at('modes must be a non-empty list of known modes');
  if (!LABELS.includes(m.label)) at('unknown label');
  else {
    if (METHOD_FOR_LABEL[m.label] !== m.method) at(`label ${m.label} requires method ${METHOD_FOR_LABEL[m.label]}, got ${m.method}`);
    if (!isLive(m.label)) at('the provider hub only carries live labels; scheduled and predicted data have their own pipelines');
  }
  if (!(m.defaultConfidence >= 0 && m.defaultConfidence <= 1)) at('defaultConfidence must be within 0..1');
  if (!Number.isFinite(m.priority)) at('priority must be a number');
  const l = m.limits;
  if (l.perMinute !== null && !(l.perMinute > 0)) at('perMinute must be positive or null');
  if (!(l.costPerCall >= 0)) at('costPerCall must be >= 0');
  if (l.monthlyCap !== null && !(l.monthlyCap >= 0)) at('monthlyCap must be >= 0');
  if (!m.simulated && l.monthlyCap === null) at('a monthly cap is required for real providers: set it to the plan limit');
  const r = m.resilience;
  if (!Number.isInteger(r.attempts) || r.attempts < 1) at('attempts must be an integer >= 1');
  if (!(r.baseDelayMs >= 0)) at('baseDelayMs must be >= 0');
  if (!Number.isInteger(r.breakerFailures) || r.breakerFailures < 1) at('breakerFailures must be an integer >= 1');
  if (!(r.breakerOpenMs > 0)) at('breakerOpenMs must be > 0');
  const t = m.licence;
  if (!/^https?:\/\/\S+$/.test(t.evidenceUrl)) at('licence.evidenceUrl must be an http(s) URL');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.checkedOn)) at('licence.checkedOn must be YYYY-MM-DD');
  if (!t.note || t.note.trim() === '') at('licence.note is required');
  for (const u of USES) if (typeof t.allows[u] !== 'boolean') at(`licence.allows.${u} must be true or false`);
  return e;
}

export function checkUse(m: ProviderManifest, use: Use): { ok: true } | { ok: false; reason: string } {
  if (m.licence.allows[use]) return { ok: true };
  const agreement = m.licence.needsWrittenAgreementFor?.includes(use) ? ' without a written agreement' : '';
  return { ok: false, reason: `${m.name} (${m.plan}): its terms do not allow "${use}"${agreement}. See ${m.licence.evidenceUrl}` };
}
