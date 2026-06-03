// OTP messaging with multi-provider fallback chain.
//
// SMS/WhatsApp order:
//   1. Brevo SMS         (env secrets: BREVO_API_KEY + BREVO_SMS_SENDER)
//   2. Infobip SMS
//   3. Twilio SMS        (env secrets: TWILIO_ACCOUNT_SID + TWILIO_AUTH_KEY)
//   4. Infobip WhatsApp  (fallback)
//   5. Twilio WhatsApp   (fallback)
//
// Email order:
//   1. Brevo Transactional Email (BREVO_API_KEY + BREVO_FROM_EMAIL)
//   2. Resend (RESEND_API_KEY + RESEND_FROM_EMAIL)
//
// Each provider is skipped silently when not configured. The first successful
// send wins; failures are logged and the chain continues. If every provider
// fails, throws an aggregated error.

import twilio from "twilio";

export type OtpChannel =
  | "brevo-sms"
  | "brevo-email"
  | "infobip-whatsapp"
  | "infobip-sms"
  | "twilio-whatsapp"
  | "twilio-sms"
  | "resend-email";

export interface SendOtpResult {
  channel: OtpChannel;
  attempts: AttemptLog[];
}

export interface AttemptLog {
  channel: OtpChannel | "skipped";
  ok: boolean;
  reason?: string;
}

// ─── Brevo ────────────────────────────────────────────────────────────────────
function brevoApiKey(): string | undefined {
  return process.env.BREVO_API_KEY || process.env.SENDINBLUE_API_KEY;
}

function brevoConfigured(): boolean {
  return !!brevoApiKey();
}

async function sendBrevoSms(to: string, body: string): Promise<void> {
  const apiKey = brevoApiKey();
  if (!apiKey) throw new Error("BREVO_API_KEY not set");

  const sender = process.env.BREVO_SMS_SENDER || "Jatek";

  const res = await fetch("https://api.brevo.com/v3/transactionalSMS/sms", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender,
      recipient: to.startsWith("+") ? to : `+${to}`,
      content: body,
      type: "transactional",
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Brevo SMS ${res.status}: ${err.slice(0, 200)}`);
  }
}

async function sendBrevoEmail(to: string, otp: string, fullBody: string): Promise<void> {
  const apiKey = brevoApiKey();
  if (!apiKey) throw new Error("BREVO_API_KEY not set");

  const fromEmail = process.env.BREVO_FROM_EMAIL || process.env.BREVO_SENDER_EMAIL || "noreply@jatek.ma";
  const fromName = process.env.BREVO_FROM_NAME || "Jatek";

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: to }],
      subject: "Votre code de vérification Jatek",
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#fff">
          <h2 style="color:#E91E63;margin:0 0 8px">Jatek</h2>
          <p style="color:#374151;margin:0 0 24px">Voici votre code de vérification :</p>
          <div style="font-size:36px;font-weight:700;letter-spacing:10px;color:#0A1B3D;
                      background:#F3F4F6;border-radius:8px;padding:16px 24px;
                      text-align:center;margin:0 0 24px">${otp}</div>
          <p style="color:#6B7280;font-size:13px;margin:0">
            Ce code est valable 5 minutes.<br>Ne le communiquez à personne.
          </p>
        </div>`,
      textContent: fullBody,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Brevo Email ${res.status}: ${err.slice(0, 300)}`);
  }
}

// ─── Infobip ──────────────────────────────────────────────────────────────────
function infobipBaseHost(): string | undefined {
  const raw = process.env.INFOBIP_BASE_URL || process.env.INFOBIP_URL;
  if (!raw) return undefined;
  return raw.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}

function infobipConfigured(): boolean {
  return !!(process.env.INFOBIP_API_KEY && infobipBaseHost());
}

async function sendInfobipSms(to: string, body: string): Promise<void> {
  const apiKey = process.env.INFOBIP_API_KEY!;
  const baseUrl = infobipBaseHost()!;
  const sender = process.env.INFOBIP_SENDER || "Jatek";
  const url = `https://${baseUrl}/sms/2/text/advanced`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `App ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      messages: [{ from: sender, destinations: [{ to }], text: body }],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Infobip SMS ${res.status}: ${err.slice(0, 200)}`);
  }
}

async function sendInfobipWhatsapp(to: string, body: string): Promise<void> {
  const apiKey = process.env.INFOBIP_API_KEY!;
  const baseUrl = infobipBaseHost()!;
  const from = process.env.INFOBIP_WA_SENDER;
  if (!from) throw new Error("INFOBIP_WA_SENDER not set");

  const url = `https://${baseUrl}/whatsapp/1/message/text`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `App ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ from, to, content: { text: body } }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Infobip WhatsApp ${res.status}: ${err.slice(0, 200)}`);
  }
}

// ─── Twilio ───────────────────────────────────────────────────────────────────
interface TwilioCredentials {
  accountSid: string;
  authToken?: string;
  apiKeySid?: string;
  apiKeySecret?: string;
  phoneNumber: string | undefined;
  messagingServiceSid: string | undefined;
  useApiKey: boolean;
}

async function getTwilioCredentials(): Promise<TwilioCredentials> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const rawAuthKey = process.env.TWILIO_AUTH_TOKEN || process.env.TWILIO_AUTH_KEY;
  const apiKeySid = process.env.TWILIO_API_KEY_SID;
  const apiKeySecret = process.env.TWILIO_API_KEY_SECRET;
  const phoneNumber = process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_PHONE_NUMBER;
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;

  if (!accountSid) throw new Error("TWILIO_ACCOUNT_SID not set");
  if (!accountSid.startsWith("AC")) {
    throw new Error(`TWILIO_ACCOUNT_SID is invalid — expected "AC..." prefix, got "${accountSid.slice(0, 4)}..."`);
  }

  if (apiKeySid && apiKeySecret && apiKeySid.startsWith("SK")) {
    return { accountSid, apiKeySid, apiKeySecret, phoneNumber, messagingServiceSid, useApiKey: true };
  }

  if (rawAuthKey?.startsWith("SK")) {
    const secret = apiKeySecret;
    if (!secret) {
      throw new Error("TWILIO_AUTH_KEY looks like an API Key SID (SK...) but TWILIO_API_KEY_SECRET is not set");
    }
    return { accountSid, apiKeySid: rawAuthKey, apiKeySecret: secret, phoneNumber, messagingServiceSid, useApiKey: true };
  }

  if (rawAuthKey) {
    return { accountSid, authToken: rawAuthKey, phoneNumber, messagingServiceSid, useApiKey: false };
  }

  throw new Error("Twilio credentials incomplete — set TWILIO_ACCOUNT_SID + TWILIO_AUTH_KEY");
}

async function getTwilioClientWithFallback() {
  const creds = await getTwilioCredentials();
  if (!creds.useApiKey) {
    return twilio(creds.accountSid, creds.authToken!);
  }

  const apiKeyClient = twilio(creds.apiKeySid!, creds.apiKeySecret!, { accountSid: creds.accountSid });

  try {
    await apiKeyClient.api.v2010.accounts(creds.accountSid).fetch();
    return apiKeyClient;
  } catch (e: any) {
    const isAuthError = e?.status === 401 || e?.code === 20003 || /authenticate/i.test(e?.message ?? "");
    if (!isAuthError) return apiKeyClient;

    const authToken = process.env.TWILIO_AUTH_TOKEN || process.env.TWILIO_AUTH_KEY;
    if (authToken && !authToken.startsWith("SK")) {
      console.warn("[Twilio] API Key auth failed — retrying with Auth Token");
      return twilio(creds.accountSid, authToken);
    }
    throw e;
  }
}

async function twilioConfigured(): Promise<boolean> {
  try {
    await getTwilioCredentials();
    return true;
  } catch {
    return false;
  }
}

async function sendTwilioSms(to: string, body: string): Promise<void> {
  const client = await getTwilioClientWithFallback();
  const { phoneNumber, messagingServiceSid } = await getTwilioCredentials();
  const from = process.env.TWILIO_SMS_FROM || phoneNumber;
  if (messagingServiceSid) {
    await client.messages.create({ to, body, messagingServiceSid });
    return;
  }
  if (!from) throw new Error("Twilio SMS sender not configured (set TWILIO_FROM_NUMBER)");
  await client.messages.create({ to, from, body });
}

async function sendTwilioWhatsapp(to: string, body: string): Promise<void> {
  const client = await getTwilioClientWithFallback();
  const from = process.env.TWILIO_WA_FROM || "whatsapp:+14155238886";
  await client.messages.create({
    to: to.startsWith("whatsapp:") ? to : `whatsapp:${to}`,
    from: from.startsWith("whatsapp:") ? from : `whatsapp:${from}`,
    body,
  });
}

// ─── Resend (email fallback) ──────────────────────────────────────────────────
function resendConfigured(): boolean {
  return !!(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
}

async function sendResendEmail(to: string, otp: string, fullBody: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY!;
  const from = process.env.RESEND_FROM_EMAIL!;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Votre code de vérification Jatek",
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#fff">
          <h2 style="color:#E91E63;margin:0 0 8px">Jatek</h2>
          <p style="color:#374151;margin:0 0 24px">Voici votre code de vérification :</p>
          <div style="font-size:36px;font-weight:700;letter-spacing:10px;color:#0A1B3D;
                      background:#F3F4F6;border-radius:8px;padding:16px 24px;
                      text-align:center;margin:0 0 24px">${otp}</div>
          <p style="color:#6B7280;font-size:13px;margin:0">
            Ce code est valable 5 minutes.<br>Ne le communiquez à personne.
          </p>
        </div>`,
      text: fullBody,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Resend ${res.status}: ${err.slice(0, 300)}`);
  }
}

// ─── Public: email OTP ────────────────────────────────────────────────────────
export async function sendOtpEmail(
  email: string,
  otp: string,
  body: string
): Promise<SendOtpResult> {
  const attempts: AttemptLog[] = [];

  // 1. Brevo email (primary)
  if (brevoConfigured() && (process.env.BREVO_FROM_EMAIL || process.env.BREVO_SENDER_EMAIL)) {
    try {
      await sendBrevoEmail(email, otp, body);
      attempts.push({ channel: "brevo-email", ok: true });
      console.info(`[OTP] sent via brevo-email to ${email}`);
      return { channel: "brevo-email", attempts };
    } catch (err: any) {
      const reason = err?.message ?? String(err);
      attempts.push({ channel: "brevo-email", ok: false, reason });
      console.warn(`[OTP] brevo-email failed for ${email}: ${reason}`);
    }
  } else {
    attempts.push({ channel: "brevo-email", ok: false, reason: "not configured" });
  }

  // 2. Resend (fallback)
  if (resendConfigured()) {
    try {
      await sendResendEmail(email, otp, body);
      attempts.push({ channel: "resend-email", ok: true });
      console.info(`[OTP] sent via resend-email to ${email}`);
      return { channel: "resend-email", attempts };
    } catch (err: any) {
      const reason = err?.message ?? String(err);
      attempts.push({ channel: "resend-email", ok: false, reason });
      console.warn(`[OTP] resend-email failed for ${email}: ${reason}`);
    }
  } else {
    attempts.push({ channel: "resend-email", ok: false, reason: "not configured" });
  }

  const summary = attempts.map((a) => `${a.channel}=${a.ok ? "ok" : a.reason}`).join(" | ");
  throw new Error(`Email OTP delivery failed: ${summary}`);
}

// ─── Public: SMS/WhatsApp OTP ─────────────────────────────────────────────────
export async function sendOtpMessage(
  to: string,
  body: string
): Promise<SendOtpResult> {
  const attempts: AttemptLog[] = [];
  const brevoReady = brevoConfigured();
  const infobipReady = infobipConfigured();
  const twilioReady = await twilioConfigured();

  type Step = { channel: OtpChannel; available: boolean; fn: () => Promise<void> };
  const steps: Step[] = [
    {
      channel: "brevo-sms",
      available: brevoReady,
      fn: () => sendBrevoSms(to, body),
    },
    {
      channel: "infobip-sms",
      available: infobipReady,
      fn: () => sendInfobipSms(to, body),
    },
    {
      channel: "twilio-sms",
      available: twilioReady,
      fn: () => sendTwilioSms(to, body),
    },
    {
      channel: "infobip-whatsapp",
      available: infobipReady && !!process.env.INFOBIP_WA_SENDER,
      fn: () => sendInfobipWhatsapp(to, body),
    },
    {
      channel: "twilio-whatsapp",
      available: twilioReady,
      fn: () => sendTwilioWhatsapp(to, body),
    },
  ];

  for (const step of steps) {
    if (!step.available) {
      attempts.push({ channel: step.channel, ok: false, reason: "not configured" });
      continue;
    }
    try {
      await step.fn();
      attempts.push({ channel: step.channel, ok: true });
      console.info(`[OTP] sent via ${step.channel} to ${to}`);
      return { channel: step.channel, attempts };
    } catch (err: any) {
      const reason = err?.message ?? String(err);
      attempts.push({ channel: step.channel, ok: false, reason });
      console.warn(`[OTP] ${step.channel} failed for ${to}: ${reason}`);
    }
  }

  const summary = attempts
    .map((a) => `${a.channel}=${a.ok ? "ok" : a.reason}`)
    .join(" | ");
  throw new Error(`All OTP providers failed: ${summary}`);
}

export async function anyOtpProviderConfigured(): Promise<boolean> {
  if (brevoConfigured()) return true;
  if (infobipConfigured()) return true;
  if (resendConfigured()) return true;
  return await twilioConfigured();
}
