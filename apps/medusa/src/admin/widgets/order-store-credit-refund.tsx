// Order page widget: refund what the store owes on this order to the
// customer's store credit instead of their payment
// (POST /admin/orders/:id/store-credit-refunds). The server refuses more than
// the order's pending difference and refuses guest orders; its message is
// shown as it comes.
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useId, useState } from "react"
import { View } from "../../../../../packages/ui/html/host.web"

import { errorText, sdk } from "../lib/sdk"
import type { CreditAccountRow } from "../lib/types"

const money = (amount: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount)

const OrderStoreCreditRefundWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const amountId = useId()
  const [amount, setAmount] = useState("")
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const refund = async () => {
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) {
      setFormError("Enter an amount above zero, up to what the store owes on this order.")
      return
    }
    setFormError(null)
    setSaving(true)
    try {
      const { account } = await sdk.client.fetch<{ account: CreditAccountRow }>(`/admin/orders/${order.id}/store-credit-refunds`, {
        method: "POST",
        body: { amount: value },
      })
      setAmount("")
      toast.success(`Refunded ${money(value, order.currency_code)} to store credit`, {
        description: `The customer now has ${money(account.balance, account.currency_code)}.`,
      })
    } catch (error) {
      setFormError(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <View className="px-6 py-4">
        <Heading level="h2">Refund to store credit</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          After a return or an exchange for less, refund what the store owes as store credit instead of to the card.
        </Text>
      </View>
      <View className="flex flex-col gap-y-3 px-6 py-4">
        <View className="flex flex-col gap-y-1">
          <Label htmlFor={amountId}>Amount ({order.currency_code.toUpperCase()})</Label>
          <Input id={amountId} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </View>
        <View aria-live="assertive" className="empty:hidden">
          {formError ? (
            <Text size="small" className="text-ui-fg-error">
              {formError}
            </Text>
          ) : null}
        </View>
        <View>
          <Button size="small" variant="secondary" isLoading={saving} onClick={() => void refund()}>
            Refund to store credit
          </Button>
        </View>
      </View>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.after",
})

export default OrderStoreCreditRefundWidget
