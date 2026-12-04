// The box office's card entry: Square's Web Payments SDK card form in
// Square's own iframe, so card data never touches this page or Medusa. Same
// flow as the register (components/pos/web-payments.tsx): load square.js,
// Square.payments(appId, locationId), payments.card(), attach, tokenize on
// Charge. The token goes to POST /admin/ticketing/holds/:id/checkout.
import { useEffect, useRef } from "react"
import { View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import { tokenize, type SquarePaymentMethod, type WebPayments } from "../pos/web-payments"
import { BOX, PAGE } from "./ticketing-copy"
import type { StoreApi, TicketingController, TicketingPageState } from "./ticketing-store"
import { ActionButton, StateBlock, Status } from "../pos/pos-ui"

const scripts = new Map<string, Promise<void>>()

/** Adds square.js once per URL; the register may already have added it. A failed load is forgotten so Try again adds it again. */
function loadScript(url: string): Promise<void> {
  if (window.Square) return Promise.resolve()
  const existing = scripts.get(url)
  if (existing) return existing
  const loading = new Promise<void>((resolve, reject) => {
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

const HOST_ID = "tix-square-card"

export function CardPayment({ page, controller, webPayments, amount, disabled }: { page: StoreApi<TicketingPageState>; controller: TicketingController; webPayments: WebPayments; amount: string; disabled: boolean }) {
  const sdk = useStore(page, (s) => s.sdk)
  const attempt = useStore(page, (s) => s.sdkAttempt)
  const charging = useStore(page, (s) => s.charging)
  // The attached SDK object; a ref, not state, because it is not data the page renders.
  const method = useRef<SquarePaymentMethod | null>(null)
  const { application_id: applicationId, location_id: locationId, script_url: scriptUrl } = webPayments

  useEffect(() => {
    let cancelled = false
    let instance: SquarePaymentMethod | null = null
    page.setState({ sdk: { status: "loading", message: null } })
    loadScript(scriptUrl)
      .then(() => {
        const square = window.Square
        if (!square) throw new Error("Square's payment script loaded without its Square object.")
        return square.payments(applicationId, locationId).card()
      })
      .then(async (created) => {
        if (cancelled) {
          void created.destroy()
          return
        }
        instance = created
        await created.attach(`#${HOST_ID}`)
        if (cancelled) return
        method.current = created
        page.setState({ sdk: { status: "ready", message: null } })
      })
      .catch((error: unknown) => {
        if (!cancelled) page.setState({ sdk: { status: "error", message: error instanceof Error ? error.message : null } })
      })
    return () => {
      cancelled = true
      if (method.current === instance) method.current = null
      if (instance) void instance.destroy()
    }
  }, [scriptUrl, applicationId, locationId, attempt, page])

  const charge = async () => {
    page.setState({ tokenError: null })
    const result = await tokenize(method.current ?? undefined)
    if (!result.ok) {
      page.setState({ tokenError: result.message })
      return
    }
    await controller.charge(result.token)
  }

  return (
    <View className="flex flex-col gap-3">
      {/* Square injects its iframe here; React renders nothing inside. */}
      <View id={HOST_ID} role="group" aria-label={BOX.cardHost} className={sdk.status === "error" ? "hidden" : "min-h-24"} />
      {sdk.status === "loading" || sdk.status === "idle" ? <Status>{BOX.cardLoading}</Status> : null}
      {sdk.status === "error" ? (
        <StateBlock
          tone="error"
          title={BOX.cardFailedTitle}
          body={sdk.message ?? undefined}
          action={<ActionButton label={PAGE.retry} onPress={() => page.setState((s) => ({ sdkAttempt: s.sdkAttempt + 1 }))} />}
        />
      ) : null}
      <ActionButton label={BOX.charge(amount)} busyLabel={BOX.charging} busy={charging} variant="primary" disabled={disabled || sdk.status !== "ready"} onPress={() => void charge()} />
    </View>
  )
}
