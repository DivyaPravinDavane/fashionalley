/**
 * Phone OTP sender for Fashion Alley.
 * Supports:
 * 1. Custom HTTP SMS URL (e.g. existing OpenCart PHP SMS provider URL):
 *    SMS_GATEWAY_URL="https://example.com/send?to={phone}&otp={otp}" (optional SMS_GATEWAY_METHOD=GET|POST)
 * 2. 2Factor.in:
 *    TWOFACTOR_API_KEY (+ optional TWOFACTOR_TEMPLATE)
 * 3. MSG91:
 *    MSG91_AUTH_KEY + MSG91_TEMPLATE_ID
 * 4. Fast2SMS:
 *    FAST2SMS_API_KEY (+ optional FAST2SMS_SENDER_ID, FAST2SMS_MESSAGE_ID for DLT)
 * 5. Twilio:
 *    TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM_NUMBER
 * 6. Meta WhatsApp Cloud API:
 *    WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID (+ optional WHATSAPP_OTP_TEMPLATE)
 */

export interface SendOtpResult {
  provider: string;
  channel: "sms" | "whatsapp";
}

export function normalizeIndianPhone(raw: string): {
  digits10: string;
  e164: string;
  with91: string;
} {
  const digits = String(raw || "").replace(/\D/g, "");
  const digits10 = digits.length >= 10 ? digits.slice(-10) : digits;
  const with91 = `91${digits10}`;
  return {
    digits10,
    with91,
    e164: `+${with91}`,
  };
}

export function maskPhoneNumber(raw: string): string {
  const { digits10 } = normalizeIndianPhone(raw);
  if (digits10.length < 4) return "your phone number";
  return `+91 ${"X".repeat(Math.max(2, digits10.length - 4))}${digits10.slice(-4)}`;
}

export function isSmsOtpConfigured(): boolean {
  return Boolean(
    process.env.SMS_GATEWAY_URL ||
      process.env.TWOFACTOR_API_KEY ||
      (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) ||
      process.env.FAST2SMS_API_KEY ||
      (process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM_NUMBER) ||
      (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
  );
}

export async function sendPhoneOtp(params: {
  phone: string;
  otp: string;
  firstName?: string;
}): Promise<SendOtpResult> {
  const { digits10, with91, e164 } = normalizeIndianPhone(params.phone);
  if (digits10.length !== 10) {
    throw new Error("Invalid 10-digit mobile number.");
  }

  const message = `Your Fashion Alley password reset code is ${params.otp}. Valid for 10 minutes. Do not share this code with anyone.`;

  // 1. Custom HTTP SMS Gateway URL (e.g., same provider already used on fashionalley.co.in)
  if (process.env.SMS_GATEWAY_URL) {
    const url = process.env.SMS_GATEWAY_URL.replace(/\{phone10\}/g, encodeURIComponent(digits10))
      .replace(/\{phone91\}/g, encodeURIComponent(with91))
      .replace(/\{phone\}/g, encodeURIComponent(digits10))
      .replace(/\{e164\}/g, encodeURIComponent(e164))
      .replace(/\{otp\}/g, encodeURIComponent(params.otp))
      .replace(/\{message\}/g, encodeURIComponent(message));

    const method = (process.env.SMS_GATEWAY_METHOD || "GET").toUpperCase();
    const res = await fetch(url, { method });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`SMS gateway error (${res.status}): ${txt.slice(0, 200)}`);
    }
    return { provider: "custom-sms", channel: "sms" };
  }

  // 2. 2Factor.in (India OTP API)
  if (process.env.TWOFACTOR_API_KEY) {
    const apiKey = process.env.TWOFACTOR_API_KEY.trim();
    const template = (process.env.TWOFACTOR_TEMPLATE || "").trim();
    const url = template
      ? `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/SMS/${encodeURIComponent(e164)}/${encodeURIComponent(params.otp)}/${encodeURIComponent(template)}`
      : `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/SMS/${encodeURIComponent(e164)}/${encodeURIComponent(params.otp)}`;
    const res = await fetch(url, { method: "GET" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.Status || "").toLowerCase() !== "success") {
      throw new Error(`2Factor SMS failed: ${data.Details || res.statusText}`);
    }
    return { provider: "2factor", channel: "sms" };
  }

  // 3. MSG91 OTP API
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: {
        authkey: process.env.MSG91_AUTH_KEY.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        template_id: process.env.MSG91_TEMPLATE_ID.trim(),
        mobile: with91,
        otp: params.otp,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.type === "error") {
      throw new Error(`MSG91 SMS failed: ${data.message || res.statusText}`);
    }
    return { provider: "msg91", channel: "sms" };
  }

  // 4. Fast2SMS (India OTP / DLT API)
  if (process.env.FAST2SMS_API_KEY) {
    const isDlt = Boolean(process.env.FAST2SMS_SENDER_ID && process.env.FAST2SMS_MESSAGE_ID);
    const payload = isDlt
      ? {
          route: "dlt",
          sender_id: process.env.FAST2SMS_SENDER_ID!.trim(),
          message: process.env.FAST2SMS_MESSAGE_ID!.trim(),
          variables_values: params.otp,
          numbers: digits10,
        }
      : {
          route: "otp",
          variables_values: params.otp,
          numbers: digits10,
        };
    const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: {
        authorization: process.env.FAST2SMS_API_KEY.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.return === false) {
      throw new Error(`Fast2SMS failed: ${JSON.stringify(data.message || res.statusText)}`);
    }
    return { provider: "fast2sms", channel: "sms" };
  }

  // 5. Twilio SMS
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID.trim();
    const token = process.env.TWILIO_AUTH_TOKEN.trim();
    const auth = Buffer.from(`${sid}:${token}`).toString("base64");
    const body = new URLSearchParams({
      To: e164,
      From: process.env.TWILIO_FROM_NUMBER.trim(),
      Body: message,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      }
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Twilio SMS failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    return { provider: "twilio", channel: "sms" };
  }

  // 6. Meta WhatsApp Cloud API
  if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    const templateName = (process.env.WHATSAPP_OTP_TEMPLATE || "otp_verification").trim();
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(
        process.env.WHATSAPP_PHONE_NUMBER_ID.trim()
      )}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: with91,
          type: "template",
          template: {
            name: templateName,
            language: { code: "en" },
            components: [
              {
                type: "body",
                parameters: [{ type: "text", text: params.otp }],
              },
              {
                type: "button",
                sub_type: "url",
                index: "0",
                parameters: [{ type: "text", text: params.otp }],
              },
            ],
          },
        }),
      }
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`WhatsApp OTP failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    return { provider: "whatsapp", channel: "whatsapp" };
  }

  throw new Error("SMS_OTP_NOT_CONFIGURED");
}
