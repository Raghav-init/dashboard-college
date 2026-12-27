const OTP_PASSWORD_REGEX =
  /\b(otp|one[- ]time password|one[- ]time passcode|verification code|verify your email|security code|login code|2fa code|two[- ]factor|password reset|reset your password|forgot password|temporary password|sign[- ]in code)\b/i;

const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,5}\)[\s.-]?)?\b(?:\d{5}[\s.-]?\d{5}|\d{3}[\s.-]\d{3}[\s.-]\d{4}|[6-9]\d{9})\b/g;

const LABELED_ROLL_REGEX =
  /\b(?:roll\s*(?:no|number|#)?|enrol(?:l)?ment\s*(?:no|number|id)?|reg(?:istration)?\s*(?:no|number|id)?|student\s*id|hall\s*ticket\s*(?:no|number)?)\s*[:#-]?\s*[A-Za-z0-9/-]{4,20}\b/gi;

// Common Indian college roll-number pattern (e.g., 21BCS042, 2023CSB1045, 22EC102)
const INLINE_ROLL_REGEX = /\b(?:20)?\d{2}[A-Z]{2,5}\d{3,5}\b/g;

/**
 * Returns true if the email looks like an OTP, verification code, or password email.
 * Such emails are skipped completely and never sent to any AI provider.
 */
export function isOtpOrPasswordEmail(subject: string, body: string): boolean {
  const combined = `${subject}\n${body.slice(0, 2000)}`;
  return OTP_PASSWORD_REGEX.test(combined);
}

/**
 * Removes phone numbers and roll/enrollment numbers before sending text to Gemini or Groq.
 */
export function sanitizeEmailText(raw: string): string {
  return raw
    .replace(LABELED_ROLL_REGEX, "[roll-removed]")
    .replace(INLINE_ROLL_REGEX, "[roll-removed]")
    .replace(PHONE_REGEX, "[phone-removed]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);
}

/**
 * Allows only https://mail.google.com links so untrusted URLs can never render as links.
 */
export function getSafeGmailUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === "https:" &&
      parsed.hostname === "mail.google.com"
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
