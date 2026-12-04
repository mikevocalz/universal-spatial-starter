// Contact details never reach a log line or an error column whole. Provider
// errors can echo the recipient back ("The 'To' number +1555… is not a valid
// phone number"), so every stored or logged error goes through redactText.

const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g
const PHONE = /\+?\d[\d ().-]{6,}\d/g
const PUSH_TOKEN = /Expo(?:nent)?PushToken\[[^\]]*\]/g
const BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi
const SECRET_LIKE = /\b(re_|sk_|AC|SK)[A-Za-z0-9]{16,}\b/g

/** `+15558675309` → `+1*******309`. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.length < 4) return "***"
  return `+${digits.slice(0, 1)}${"*".repeat(Math.max(digits.length - 4, 1))}${digits.slice(-3)}`
}

/** `ada@example.com` → `a***@example.com`. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@")
  if (at < 1) return "***"
  return `${email[0]}***${email.slice(at)}`
}

/** Removes emails, phone numbers, push tokens and credentials from free text, and bounds its length. */
export function redactText(text: string, max = 300): string {
  return text
    .replace(PUSH_TOKEN, "ExponentPushToken[***]")
    .replace(BEARER, "$1 ***")
    .replace(SECRET_LIKE, "$1***")
    .replace(EMAIL, (_match, domain: string) => `***@${domain}`)
    .replace(PHONE, (match) => maskPhone(match))
    .slice(0, max)
}
