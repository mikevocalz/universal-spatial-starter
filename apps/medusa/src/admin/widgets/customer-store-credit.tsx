// Customer page widget: the customer's store credit balance with its latest
// movements, and a goodwill credit or a correction
// (POST /admin/customers/:id/store-credit). One key per submitted form, so a
// double click or a retried request posts once.
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminCustomer, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Label, Skeleton, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useId, useState } from "react"
import { View } from "../../../../../packages/ui/html/host.web"

import { errorText, sdk } from "../lib/sdk"
import type { CreditAccountRow } from "../lib/types"

const money = (amount: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount)
const newKey = () => `adjust:${crypto.randomUUID()}`

const CustomerStoreCreditWidget = ({ data: customer }: DetailWidgetProps<AdminCustomer>) => {
  const amountId = useId()
  const noteId = useId()
  const hintId = useId()
  const [account, setAccount] = useState<CreditAccountRow | null | undefined>(undefined)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [key, setKey] = useState(newKey)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const { accounts } = await sdk.client.fetch<{ accounts: CreditAccountRow[] }>(`/admin/customers/${customer.id}/store-credit`)
      if (signal?.aborted) return
      setAccount(accounts[0] ?? null)
      setLoadError(null)
    } catch (error) {
      if (!signal?.aborted) setLoadError(errorText(error))
    }
  }, [customer.id])

  useEffect(() => {
    const controller = new AbortController()
    // Let Strict Mode clean up a discarded mount before starting the request.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal)
    })
    return () => controller.abort()
  }, [load])

  const submit = async () => {
    const value = Number(amount)
    if (!Number.isFinite(value) || value === 0) {
      setFormError("Enter an amount, for example 25 to add or -25 to take away.")
      return
    }
    setFormError(null)
    setSaving(true)
    try {
      const { account: next } = await sdk.client.fetch<{ account: CreditAccountRow }>(`/admin/customers/${customer.id}/store-credit`, {
        method: "POST",
        body: { amount: value, idempotency_key: key, ...(note.trim() ? { note: note.trim() } : {}) },
      })
      setAccount(next)
      setAmount("")
      setNote("")
      setKey(newKey())
      toast.success(`Store credit is now ${money(next.balance, next.currency_code)}`)
    } catch (error) {
      setFormError(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <View className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Store credit</Heading>
        {account ? (
          <Text size="small" weight="plus" className="tabular-nums">
            {money(account.balance, account.currency_code)}
          </Text>
        ) : null}
      </View>
      {loadError ? (
        <View className="flex flex-col items-start gap-y-2 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle" role="alert">
            Couldn&apos;t load store credit: {loadError}
          </Text>
          <Button size="small" variant="secondary" onClick={() => void load()}>
            Try again
          </Button>
        </View>
      ) : account === undefined ? (
        <View className="px-6 py-4" aria-busy="true" aria-label="Loading store credit">
          <Skeleton className="h-5 w-full" />
        </View>
      ) : (
        <>
          {account?.entries.length ? (
            <View role="list" className="flex flex-col gap-y-1 px-6 py-4">
              {account.entries.slice(0, 5).map((e) => (
                <View role="listitem" key={e.id} className="flex justify-between gap-x-4">
                  <Text size="small" className="text-ui-fg-subtle">
                    {e.note ?? e.kind}
                  </Text>
                  <Text size="small" className="tabular-nums">
                    {money(e.amount, account.currency_code)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text size="small" className="text-ui-fg-subtle px-6 py-4">
              No store credit yet. Refunds to store credit and goodwill credit show here.
            </Text>
          )}
          <View className="flex flex-col gap-y-3 px-6 py-4">
            <View className="flex flex-col gap-y-1">
              <Label htmlFor={amountId}>Amount</Label>
              <Input id={amountId} inputMode="decimal" value={amount} aria-describedby={hintId} onChange={(e) => setAmount(e.target.value)} />
              <Text id={hintId} size="small" className="text-ui-fg-subtle">
                A negative amount takes credit away. The balance never goes below zero.
              </Text>
            </View>
            <View className="flex flex-col gap-y-1">
              <Label htmlFor={noteId}>Reason (optional)</Label>
              <Input id={noteId} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
            </View>
            <View aria-live="assertive" className="empty:hidden">
              {formError ? (
                <Text size="small" className="text-ui-fg-error">
                  {formError}
                </Text>
              ) : null}
            </View>
            <View>
              <Button size="small" variant="secondary" isLoading={saving} onClick={() => void submit()}>
                Update store credit
              </Button>
            </View>
          </View>
        </>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "customer.details.after",
})

export default CustomerStoreCreditWidget
