import { createHash, randomInt } from "node:crypto"

// Gift card codes: 16 characters from an alphabet without look-alikes (no 0,
// O, 1, I, L), about 79 bits of randomness, shown as four groups of four.
// Only a SHA-256 of the normalised code is stored; with that much randomness
// a fast hash is enough to make the stored value useless to a reader.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const LENGTH = 16

export function generateGiftCardCode(): string {
  let raw = ""
  for (let i = 0; i < LENGTH; i++) raw += ALPHABET[randomInt(ALPHABET.length)]
  return raw.match(/.{4}/g)!.join("-")
}

/** Upper case, with spaces and dashes removed, so "abcd efgh-..." and "ABCD-EFGH-..." are the same code. */
export function normalizeGiftCardCode(code: string): string {
  return code.toUpperCase().replace(/[\s-]+/g, "")
}

/** Null when the text cannot be a code at all, so a lookup is never made for it. */
export function hashGiftCardCode(code: unknown): string | null {
  if (typeof code !== "string") return null
  const normalized = normalizeGiftCardCode(code)
  if (normalized.length !== LENGTH || [...normalized].some((c) => !ALPHABET.includes(c))) return null
  return createHash("sha256").update(normalized).digest("hex")
}

export const lastFour = (code: string): string => normalizeGiftCardCode(code).slice(-4)
