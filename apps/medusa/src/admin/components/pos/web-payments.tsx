// Square's Web Payments SDK on the register: card and gift card entry in
// Square's own iframe, so card data never touches this page or Medusa. The
// script URL, application id and location id come from the authenticated
// capabilities route (contract.ts `web_payments`), never from a build
// variable. Flow per https://developer.squareup.com/docs/web-payments/take-card-payment:
// load square.js, Square.payments(appId, locationId), payments.card() or
// payments.giftCard(), attach to a host element, tokenize() on Charge.
import { useEffect, type MutableRefObject } from "react"
import { View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import type { SquarePosCapabilitiesResponse } from "../../../../../../packages/commerce/square-pos/contract"
import { PAGE, TENDER } from "./pos-copy"
import type { PosPageState, SdkMethod, StoreApi } from "./pos-store"
import { ActionButton, StateBlock, Status } from "./pos-ui"

// The part of the SDK this page calls, typed from Square's reference
// (https://developer.squareup.com/reference/sdks/web/payments).
interface SquareTokenResult {
  status: string
  token?: string
  errors?: readonly { message: string }[]
}

export interface SquarePaymentMethod {
  attach(target: string): Promise<void>
  tokenize(): Promise<SquareTokenResult>
  destroy(): Promise<boolean>
}

interface SquarePayments {
  card(): Promise<SquarePaymentMethod>
  giftCard(): Promise<SquarePaymentMethod>
}

interface SquareWebPaymentsSdk {
  payments(applicationId: string, locationId: string): SquarePayments
}

declare global {
  interface Window {
    Square?: SquareWebPaymentsSdk
  }
}

export type WebPayments = NonNullable<SquarePosCapabilitiesResponse["web_payments"]>

/** The attached methods, by kind, for the Charge handler to tokenize. A ref, not state: it holds SDK objects. */
export type MethodRegistry = MutableRefObject<Partial<Record<SdkMethod, SquarePaymentMethod>>>

const scripts = new Map<string, Promise<void>>()

/** Adds square.js once per URL. A failed load is forgotten so "Try again" adds it again. */
function loadScript(url: string): Promise<void> {
  const existing = scripts.get(url)
  if (existing) return existing
  const loading = new Promise<void>((resolve, reject) => {
    if (window.Square) {
      resolve()
      return
    }
    const script = document.createElement("script")
    script.src = url
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove()
      scripts.delete(url)
      reject(new Error("Square's payment script did not load. Check the connection."))
    }
    document.head.appendChild(script)
  })
  scripts.set(url, loading)
  return loading
}

/** Turns the SDK's token answer into a source id or the SDK's own words for what is wrong. */
export async function tokenize(method: SquarePaymentMethod | undefined): Promise<{ ok: true; token: string } | { ok: false; message: string }> {
  if (!method) return { ok: false, message: TENDER.cardLoading }
  try {
    const result = await method.tokenize()
    if (result.status === "OK" && result.token) return { ok: true, token: result.token }
    const message = result.errors?.map((e) => e.message).join(" ") || "Square could not read these details."
    return { ok: false, message }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Square could not read these details." }
  }
}

export function SquareMethodHost({
  method,
  webPayments,
  page,
  registry,
}: {
  method: SdkMethod
  webPayments: WebPayments
  page: StoreApi<PosPageState>
  registry: MethodRegistry
}) {
  const sdk = useStore(page, (s) => s.sdk[method])
  const attempt = useStore(page, (s) => s.sdkAttempt)
  const hostId = `pos-sq-${method}`
  const { application_id: applicationId, location_id: locationId, script_url: scriptUrl } = webPayments

  useEffect(() => {
    let cancelled = false
    let instance: SquarePaymentMethod | null = null
    // The registry object itself never changes; only its entries do.
    const methods = registry.current
    const setSdk = (next: PosPageState["sdk"][SdkMethod]) => page.setState((s) => ({ sdk: { ...s.sdk, [method]: next } }))
    setSdk({ status: "loading", message: null })
    loadScript(scriptUrl)
      .then(() => {
        const square = window.Square
        if (!square) throw new Error("Square's payment script loaded without its Square object.")
        const payments = square.payments(applicationId, locationId)
        return method === "card" ? payments.card() : payments.giftCard()
      })
      .then(async (created) => {
        if (cancelled) {
          void created.destroy()
          return
        }
        instance = created
        await created.attach(`#${hostId}`)
        if (cancelled) return
        methods[method] = created
        setSdk({ status: "ready", message: null })
      })
      .catch((error: unknown) => {
        if (!cancelled) setSdk({ status: "error", message: error instanceof Error ? error.message : null })
      })
    return () => {
      cancelled = true
      if (methods[method] === instance) delete methods[method]
      if (instance) void instance.destroy()
    }
  }, [method, scriptUrl, applicationId, locationId, attempt, hostId, page, registry])

  return (
    <View className="flex flex-col gap-2">
      {/* Square injects its iframe here; React renders nothing inside. */}
      <View id={hostId} aria-label={method === "card" ? TENDER.cardHost : TENDER.giftCardHost} role="group" className={sdk.status === "error" ? "hidden" : "min-h-24"} />
      {sdk.status === "loading" || sdk.status === "idle" ? <Status>{TENDER.cardLoading}</Status> : null}
      {sdk.status === "error" ? (
        <StateBlock
          tone="error"
          title={TENDER.cardFailedTitle}
          body={sdk.message ?? undefined}
          action={<ActionButton label={PAGE.retry} onPress={() => page.setState((s) => ({ sdkAttempt: s.sdkAttempt + 1 }))} />}
        />
      ) : null}
    </View>
  )
}
