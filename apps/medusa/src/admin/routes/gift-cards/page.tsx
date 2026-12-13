// Gift cards: issue a card (POST /admin/gift-cards), whose code is shown
// once, here, and then only by its last four characters; see balances; and
// stop a card that was reported lost (POST /admin/gift-cards/:id).
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Alert, Button, Container, Heading, Input, Label, Skeleton, StatusBadge, Table, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useId, useState } from "react"
import { View } from "../../../../../../packages/ui/html/host.web"
// host.web re-exports the styled kit only; the plain semantic <form> lives in elements.web.
import { Form } from "../../../../../../packages/ui/html/elements.web"

import { errorText, sdk } from "../../lib/sdk"
import type { GiftCardRow } from "../../lib/types"

const money = (amount: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount)

const GiftCardsPage = () => {
  const amountId = useId()
  const noteId = useId()
  const amountHint = useId()
  const [cards, setCards] = useState<GiftCardRow[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [formError, setFormError] = useState<string | null>(null)
  const [issuing, setIssuing] = useState(false)
  const [issued, setIssued] = useState<{ code: string; card: GiftCardRow } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const { gift_cards } = await sdk.client.fetch<{ gift_cards: GiftCardRow[] }>("/admin/gift-cards")
      if (signal?.aborted) return
      setCards(gift_cards)
      setLoadError(null)
    } catch (error) {
      if (!signal?.aborted) setLoadError(errorText(error))
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    // Let Strict Mode clean up a discarded mount before starting the request.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal)
    })
    return () => controller.abort()
  }, [load])

  const issue = async () => {
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) {
      setFormError("Enter an amount above zero, for example 100.")
      return
    }
    setFormError(null)
    setIssuing(true)
    try {
      const { gift_card, code } = await sdk.client.fetch<{ gift_card: GiftCardRow; code: string }>("/admin/gift-cards", {
        method: "POST",
        body: { amount: value, ...(note.trim() ? { note: note.trim() } : {}) },
      })
      setIssued({ code, card: gift_card })
      setAmount("")
      setNote("")
      void load()
    } catch (error) {
      setFormError(errorText(error))
    } finally {
      setIssuing(false)
    }
  }

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success("Code copied")
    } catch {
      toast.error("Couldn't copy the code", { description: "Select it and copy it by hand." })
    }
  }

  const toggle = async (card: GiftCardRow) => {
    setBusy(card.id)
    try {
      await sdk.client.fetch(`/admin/gift-cards/${card.id}`, { method: "POST", body: { disabled: !card.disabled_at } })
      toast.success(card.disabled_at ? `Card ending ${card.code_last4} can be used again` : `Card ending ${card.code_last4} stopped`)
    } catch (error) {
      toast.error("That didn't go through", { description: errorText(error) })
    } finally {
      setBusy(null)
      void load()
    }
  }

  return (
    <View className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <View className="flex flex-col gap-y-1 px-6 py-4">
          <Heading level="h1">Gift cards</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Issue a gift card and give its code to the customer. The code is shown once; after that only its last four characters are kept.
          </Text>
        </View>
        <Form
          className="flex flex-col gap-y-3 px-6 py-4"
          aria-label="Issue a gift card"
          onSubmit={(event: { preventDefault: () => void }) => {
            event.preventDefault()
            void issue()
          }}
        >
          <View className="grid gap-3 sm:grid-cols-2">
            <View className="flex flex-col gap-y-1">
              <Label htmlFor={amountId}>Amount (USD)</Label>
              <Input
                id={amountId}
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={formError ? true : undefined}
                aria-describedby={formError ? amountHint : undefined}
                required
              />
            </View>
            <View className="flex flex-col gap-y-1">
              <Label htmlFor={noteId}>Note (optional)</Label>
              <Input id={noteId} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="For example: goodwill, order 1042" />
            </View>
          </View>
          {formError ? (
            <Text id={amountHint} size="small" className="text-ui-fg-error" role="alert">
              {formError}
            </Text>
          ) : null}
          <View>
            <Button type="submit" size="small" isLoading={issuing}>
              Issue gift card
            </Button>
          </View>
        </Form>
        {issued ? (
          <View className="px-6 py-4" role="status">
            <Alert variant="success">
              <View className="flex flex-col gap-y-2">
                <Text size="small">
                  Gift card for {money(issued.card.balance, issued.card.currency_code)} issued. Copy the code now: it won&apos;t be shown again.
                </Text>
                <View className="flex flex-wrap items-center gap-2">
                  <Text size="large" weight="plus" className="font-mono tracking-wider">
                    {issued.code}
                  </Text>
                  <Button size="small" variant="secondary" onClick={() => void copy(issued.code)}>
                    Copy code
                  </Button>
                  <Button size="small" variant="transparent" onClick={() => setIssued(null)}>
                    Done
                  </Button>
                </View>
              </View>
            </Alert>
          </View>
        ) : null}
      </Container>

      <Container className="divide-y p-0">
        <View className="px-6 py-4">
          <Heading level="h2">Issued cards</Heading>
        </View>
        {loadError ? (
          <View className="px-6 py-4">
            <Alert variant="error">Couldn&apos;t load gift cards: {loadError}</Alert>
          </View>
        ) : cards === null ? (
          <View className="px-6 py-4" aria-busy="true" aria-label="Loading gift cards">
            <Skeleton className="h-10 w-full" />
          </View>
        ) : cards.length === 0 ? (
          <View className="px-6 py-4">
            <Text size="small" className="text-ui-fg-subtle">
              No gift cards yet. Issue one above.
            </Text>
          </View>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Card</Table.HeaderCell>
                <Table.HeaderCell>Balance</Table.HeaderCell>
                <Table.HeaderCell>Note</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>
                  <Text className="sr-only">Actions</Text>
                </Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {cards.map((card) => (
                <Table.Row key={card.id}>
                  <Table.Cell className="font-mono">Ending {card.code_last4}</Table.Cell>
                  <Table.Cell className="tabular-nums">{money(card.balance, card.currency_code)}</Table.Cell>
                  <Table.Cell>{card.note ?? ""}</Table.Cell>
                  <Table.Cell>
                    <StatusBadge color={card.disabled_at ? "red" : card.balance > 0 ? "green" : "grey"}>
                      {card.disabled_at ? "Stopped" : card.balance > 0 ? "Active" : "Used up"}
                    </StatusBadge>
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    <Button
                      size="small"
                      variant="secondary"
                      isLoading={busy === card.id}
                      disabled={busy !== null}
                      aria-label={`${card.disabled_at ? "Let card be used again" : "Stop card"} ending ${card.code_last4}`}
                      onClick={() => void toggle(card)}
                    >
                      {card.disabled_at ? "Allow again" : "Stop card"}
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Container>
    </View>
  )
}

export const config = defineRouteConfig({ label: "Gift cards" })
export default GiftCardsPage
