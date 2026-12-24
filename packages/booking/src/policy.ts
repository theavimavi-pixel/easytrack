// Booking licence & regulatory policy guards (Step 8).
// - Metro tickets via ONDC buyer app require a registered company and approved participant status.
// - IRCTC railway booking is hard-blocked unless an authorised-partner licence is verified.

export interface BookingEnablementConfig {
  companyRegistered: boolean;
  ondcParticipantApproved: boolean;
  irctcAuthorisedPartner: boolean;
}

export interface PolicyDecision {
  allowed: boolean;
  reason?: string;
}

export function canBookMetroViaOndc(cfg: BookingEnablementConfig): PolicyDecision {
  if (!cfg.companyRegistered) {
    return { allowed: false, reason: 'company_registration_required' };
  }
  if (!cfg.ondcParticipantApproved) {
    return { allowed: false, reason: 'ondc_participant_approval_required' };
  }
  return { allowed: true };
}

export function canBookRailViaIrctc(cfg: BookingEnablementConfig): PolicyDecision {
  if (!cfg.irctcAuthorisedPartner) {
    return { allowed: false, reason: 'irctc_partner_licence_required' };
  }
  return { allowed: true };
}

export function assertBookingAllowed(
  mode: 'metro_ondc' | 'rail_irctc',
  cfg: BookingEnablementConfig,
): void {
  const decision = mode === 'metro_ondc' ? canBookMetroViaOndc(cfg) : canBookRailViaIrctc(cfg);
  if (!decision.allowed) {
    throw new Error(decision.reason ?? 'booking_not_allowed');
  }
}
