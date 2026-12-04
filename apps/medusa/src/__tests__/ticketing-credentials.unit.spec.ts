import { randomBytes } from "node:crypto"

import { readCredentialKeys, signCredential, verifyCredentialPayload } from "../modules/ticketing/credentials"

const key = (bytes = 32) => randomBytes(bytes).toString("base64")
const claims = { credentialId: "tcred_1", sessionId: "tses_1", businessId: "biz_a" }

describe("ticket QR payloads", () => {
  const keys = readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `k1:${key()}`, TICKETING_CREDENTIAL_ACTIVE_KEY_ID: "k1" }, true)

  it("verifies a payload it signed and returns its claims", () => {
    expect(verifyCredentialPayload(keys, signCredential(keys, claims))).toEqual(claims)
  })

  it("rejects a payload whose claims were edited", () => {
    const [prefix, kid, , signature] = signCredential(keys, claims).split(".")
    const edited = Buffer.from(JSON.stringify({ c: "tcred_2", s: "tses_1", b: "biz_a" })).toString("base64url")
    expect(verifyCredentialPayload(keys, [prefix, kid, edited, signature].join("."))).toBeNull()
  })

  it("rejects a payload signed with a key this server does not hold", () => {
    const other = readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `k1:${key()}` }, true)
    expect(verifyCredentialPayload(keys, signCredential(other, claims))).toBeNull()
  })

  it("rejects malformed payloads without throwing", () => {
    for (const payload of ["", "ATQ1", "ATQ1.k1.e30.", "XYZ1.k1.e30.AAAA", "ATQ1.k9.e30.AAAA", "a".repeat(600)]) {
      expect(verifyCredentialPayload(keys, payload)).toBeNull()
    }
  })

  it("keeps verifying old tickets after the active key rotates", () => {
    const k1 = key()
    const before = readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `k1:${k1}` }, true)
    const after = readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `k1:${k1},k2:${key()}`, TICKETING_CREDENTIAL_ACTIVE_KEY_ID: "k2" }, true)
    expect(verifyCredentialPayload(after, signCredential(before, claims))).toEqual(claims)
    expect(signCredential(after, claims).split(".")[1]).toBe("k2")
  })

  it("requires real keys in a strict environment and refuses short or reserved ones", () => {
    expect(() => readCredentialKeys({}, true)).toThrow(/TICKETING_CREDENTIAL_KEYS is required/)
    expect(() => readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `k1:${key(16)}` }, true)).toThrow(/at least 32 bytes/)
    expect(() => readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `dev:${key()}` }, false)).toThrow(/reserved/)
    expect(() => readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `k1:${key()}`, TICKETING_CREDENTIAL_ACTIVE_KEY_ID: "k3" }, true)).toThrow(/must name a key/)
  })

  it("signs with a development key only outside strict environments", () => {
    const dev = readCredentialKeys({}, false)
    expect(dev.activeKeyId).toBe("dev")
    expect(verifyCredentialPayload(keys, signCredential(dev, claims))).toBeNull()
  })
})
