import { createHash, randomInt } from "crypto";
import bcrypt from "bcryptjs";

const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES || 10);
const DEV_MODE = process.env.OTP_DEV_MODE === "true";
const RESEND_API_URL = "https://api.resend.com/emails";

type OtpPurpose = "signup" | "login" | "reset";

export function generateOtpCode(): string {
  // 6-digit numeric
  return String(randomInt(100000, 999999));
}

export async function hashOtp(code: string): Promise<string> {
  return bcrypt.hash(code, 10);
}

export async function verifyOtpHash(code: string, hash: string): Promise<boolean> {
  return bcrypt.compare(code, hash);
}

export function getOtpExpiry(): Date {
  const d = new Date();
  d.setMinutes(d.getMinutes() + OTP_EXPIRY_MINUTES);
  return d;
}

export async function sendOtp(
  email: string,
  code: string,
  purpose: OtpPurpose
) {
  if (DEV_MODE) {
    console.log(`[OTP DEV] ${purpose} for ${email}: ${code}`);
    return { sent: true, channel: "console" };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OTP_FROM_EMAIL;

  if (!apiKey) {
    throw new Error(
      "Missing RESEND_API_KEY; configure Resend or enable OTP_DEV_MODE"
    );
  }
  if (!from) {
    throw new Error(
      "Missing OTP_FROM_EMAIL; set it to a verified Resend sender address"
    );
  }

  const content = createOtpEmailTemplate(code, purpose);
  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      ...content,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `Resend email request failed with status ${response.status}`
    );
  }

  return { sent: true, channel: "resend" };
}

function createOtpEmailTemplate(code: string, purpose: OtpPurpose) {
  const messages: Record<OtpPurpose, { subject: string; instruction: string }> = {
    signup: {
      subject: "Verify your email address",
      instruction: "Enter this code to finish creating your account.",
    },
    login: {
      subject: "Your sign-in code",
      instruction: "Enter this code to sign in to your account.",
    },
    reset: {
      subject: "Your password reset code",
      instruction: "Enter this code to continue resetting your password.",
    },
  };
  const { subject, instruction } = messages[purpose];
  const expiry = `This code expires in ${OTP_EXPIRY_MINUTES} minutes.`;

  return {
    subject,
    text: `${instruction}\n\n${code}\n\n${expiry}\nFor your security, do not share this code with anyone. If you did not request it, you can ignore this email.`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background-color:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#172033;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;">
      <tr>
        <td style="padding:40px 36px;">
          <p style="margin:0 0 12px;color:#5865d9;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Account security</p>
          <h1 style="margin:0 0 16px;font-size:25px;line-height:1.3;color:#172033;">${subject}</h1>
          <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#4b5568;">${instruction}</p>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;background:#f4f6fb;border-radius:12px;">
            <tr>
              <td style="padding:18px 28px;font-size:32px;font-weight:700;letter-spacing:8px;color:#172033;">${code}</td>
            </tr>
          </table>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#4b5568;">${expiry}</p>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#4b5568;">For your security, do not share this code. If you did not request it, you can ignore this email.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}

export function hashForLog(code: string): string {
  return createHash("sha256").update(code).digest("hex").slice(0, 8);
}
