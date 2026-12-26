// Email delivery for passwordless sign-in codes through the injected sendCode callback.
// Rule: sign-in codes are NEVER printed to the console outside development.
export type EmailProviderKind = 'resend' | 'webhook';

export interface EmailProviderConfig {
  provider: EmailProviderKind;
  apiKey: string;
  from: string;
  endpoint?: string; // required for 'webhook'; defaults to Resend API for 'resend'
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface SendCodeResult {
  ok: boolean;
  status?: number;
}

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

/** Builds an async HTTP email sender for production/staging. Never prints codes to stdout/stderr. */
export function createHttpEmailSender(cfg: EmailProviderConfig): (email: string, code: string) => Promise<SendCodeResult> {
  if (!cfg.apiKey || cfg.apiKey.trim().length < 8) throw new Error('email_api_key_required');
  if (!cfg.from || !cfg.from.includes('@')) throw new Error('email_from_required');
  const endpoint = cfg.provider === 'resend' ? (cfg.endpoint ?? RESEND_ENDPOINT) : (cfg.endpoint ?? '');
  if (!endpoint || !endpoint.startsWith('https://')) throw new Error('email_https_endpoint_required');
  const doFetch = cfg.fetchImpl ?? fetch;
  const timeoutMs = cfg.timeoutMs ?? 5_000;

  return async (email: string, code: string): Promise<SendCodeResult> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const payload =
        cfg.provider === 'resend'
          ? {
              from: cfg.from,
              to: [email],
              subject: 'Your EasyTrackNow sign-in code',
              text:
                `Your EasyTrackNow sign-in code is ${code}.\n\n` +
                `It expires in 10 minutes. Never share this code with anyone.\n` +
                `If you did not request this code, you can safely ignore this email.\n\n` +
                `This is an automated message — please do not reply to this email.`,
              html:
                `<div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#F5F5F5;color:#1D1D1F;border-radius:12px;">` +
                `<div style="font-size:18px;font-weight:600;color:#800020;margin-bottom:12px;">EasyTrackNow</div>` +
                `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;">Use the verification code below to sign in to your EasyTrackNow account:</p>` +
                `<div style="background:#FFFFFF;border:1px solid #DCDCE2;border-radius:10px;padding:16px;text-align:center;font-size:28px;font-weight:600;letter-spacing:6px;color:#800020;margin:16px 0;">${code}</div>` +
                `<p style="margin:0 0 12px;font-size:13px;color:#4B4B52;line-height:1.5;">This code expires in <strong>10 minutes</strong>. Never share it with anyone. If you did not request this code, you can safely ignore this email.</p>` +
                `<hr style="border:none;border-top:1px solid #DCDCE2;margin:16px 0;" />` +
                `<p style="margin:0;font-size:12px;color:#6E6E73;line-height:1.4;">This is an automated message — <strong>please do not reply to this email</strong>. Replies to this address are not monitored.</p>` +
                `</div>`,
            }
          : {
              from: cfg.from,
              to: email,
              subject: 'Your EasyTrackNow sign-in code',
              code,
              expiresInMinutes: 10,
            };
      const res = await doFetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`email_delivery_failed_${res.status}`);
      return { ok: true, status: res.status };
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * Resolves the sendCode callback from environment variables.
 * In production (dev !== true), refuses to start without a configured HTTPS email provider.
 */
export function resolveSendCode(opts: {
  dev: boolean;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  devLogger?: (line: string) => void;
}): (email: string, code: string) => void {
  const env = opts.env ?? process.env;
  const provider = env.ETN_EMAIL_PROVIDER as EmailProviderKind | undefined;
  if (provider === 'resend' || provider === 'webhook') {
    const sender = createHttpEmailSender({
      provider,
      apiKey: env.ETN_EMAIL_API_KEY ?? '',
      from: env.ETN_EMAIL_FROM ?? '',
      endpoint: env.ETN_EMAIL_ENDPOINT,
      fetchImpl: opts.fetchImpl,
    });
    return (email: string, code: string) => {
      void sender(email, code).catch((err: unknown) => {
        // Never log the code or API key; only log a coarse delivery error.
        const msg = err instanceof Error ? err.message.slice(0, 80) : 'unknown_error';
        console.error(`[email] delivery failed: ${msg}`);
      });
    };
  }
  if (!opts.dev || env.NODE_ENV === 'production') {
    throw new Error('email_provider_required_in_production');
  }
  const log = opts.devLogger ?? ((line: string) => console.log(line));
  return (email: string, code: string) => {
    log(`[DEV ONLY] sign-in code for ${email}: ${code}`);
  };
}
