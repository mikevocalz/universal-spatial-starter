export const profilePhoneError = 'Enter a 10-digit U.S. or Canadian number, or use + with an international country code.';

/** A contact detail, not proof of ownership. Blank explicitly removes it. */
export function parseProfilePhone(value: unknown): string | null | undefined {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 40) return undefined;
  const input = value.trim();
  if (!input) return null;
  if (!/^\+?[0-9 ().-]+$/.test(input)) return undefined;
  const phone = input.replace(/[ ().-]/g, '');
  if (/^\+[1-9][0-9]{7,14}$/.test(phone)) return phone;
  if (/^[2-9][0-9]{2}[2-9][0-9]{6}$/.test(phone)) return '+1' + phone;
  if (/^1[2-9][0-9]{2}[2-9][0-9]{6}$/.test(phone)) return '+' + phone;
  return undefined;
}
