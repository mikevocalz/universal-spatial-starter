import { hkdfSync } from "node:crypto"

import { readMedusaEnv } from "./env"

/** The Square POS payment provider's proof key: HKDF of JWT_SECRET with its own label, never the JWT key itself. */
export function squarePosProofKeyFrom(jwtSecret: string): string {
  return Buffer.from(hkdfSync("sha256", jwtSecret, "", "square-pos-payment-proof", 32)).toString("hex")
}

export const squarePosProofKey = (env: NodeJS.ProcessEnv = process.env) => squarePosProofKeyFrom(readMedusaEnv(env).jwtSecret)
