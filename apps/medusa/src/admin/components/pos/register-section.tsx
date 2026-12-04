// Register: find items, build Medusa's cart, take payment through the tender
// the server allows, show the receipt. Every amount on this screen comes from
// Medusa (catalog prices, cart totals, checkout payments); the browser only
// checks that typed amounts parse and that split parts reach the total.
import { useEffect, useMemo, useRef, type RefObject } from "react"
import { Button, Fieldset, Input, Label, Legend, Link, List, ListItem, Paragraph, Text, View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import type { SquarePosCatalogVariant, SquarePosCheckout, SquarePosTender } from "../../../../../../packages/commerce/square-pos/contract"
import { CHECKOUT_STATUS_LABEL, errorMessage, formatMoney, parseMinor, TENDER_LABEL, tenderReason } from "../../../../../../packages/commerce/square-pos/copy"
import type { RegisterState } from "../../../../../../packages/commerce/square-pos/register-store"
import { canSplit } from "../../../../../../packages/commerce/square-pos/tenders"
import { CART, CATALOG, PAGE, RECEIPT, TENDER } from "./pos-copy"
import type { PosController, PosPageState, SplitTender, StoreApi, TenderChoice } from "./pos-store"
import { ActionButton, Field, FOCUS, InlineMessage, MoneyRow, Panel, SelectField, SmallForm, StateBlock, Status } from "./pos-ui"
import { SquareMethodHost, tokenize, type MethodRegistry } from "./web-payments"

interface Stores {
  page: StoreApi<PosPageState>
  register: StoreApi<RegisterState>
  controller: PosController
}

const SPLITTABLE: readonly SplitTender[] = ["card", "cash", "gift_card"]
const SEARCH_DELAY_MS = 250
const VERIFY_EVERY_MS = 3000

export function RegisterSection({ page, register, controller }: Stores) {
  const barcodeRef = useRef<HTMLInputElement>(null)
  const registry: MethodRegistry = useRef({})
  const sale = useStore(register, (s) => s.sale)

  // A new sale (or a new location) starts at the barcode field, ready for the scanner.
  // This runs after the field is enabled again, which a focus call inside the click handler would not see.
  useEffect(() => {
    if (sale === "idle") barcodeRef.current?.focus()
  }, [sale])

  return (
    <View className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_24rem]">
      {/* The sale comes first in the DOM and on narrow screens, so the total and Charge stay near
          the top on an iPad; from lg the grid places it in the right column, items on the left. */}
      <View className="flex min-w-0 flex-col gap-3 lg:col-start-2 lg:row-start-1">
        <CartPanel page={page} register={register} controller={controller} />
        {sale === "paid" ? (
          <ReceiptPanel register={register} onNewSale={controller.newSale} />
        ) : sale === "awaiting_payment" ? (
          <AwaitingPanel page={page} register={register} />
        ) : (
          <TenderPanel page={page} register={register} registry={registry} />
        )}
      </View>
      <View className="min-w-0 lg:col-start-1 lg:row-start-1">
        <CatalogPanel page={page} register={register} controller={controller} barcodeRef={barcodeRef} />
      </View>
    </View>
  )
}

// ------------------------------------------------------------------ catalog

function CatalogPanel({ page, register, controller, barcodeRef }: Stores & { barcodeRef: RefObject<HTMLInputElement | null> }) {
  const barcode = useStore(page, (s) => s.barcode)
  const searchText = useStore(page, (s) => s.searchText)
  const variants = useStore(register, (s) => s.variants)
  const catalogStatus = useStore(register, (s) => s.catalogStatus)
  const catalogError = useStore(register, (s) => s.catalogError)
  const query = useStore(register, (s) => s.query)
  const scanMiss = useStore(register, (s) => s.scanMiss)
  const cartBusy = useStore(register, (s) => s.cartBusy)
  const locked = useStore(register, (s) => s.sale !== "idle" && s.sale !== "failed")
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const onSearch = (text: string) => {
    page.setState({ searchText: text })
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void register.getState().search(text), SEARCH_DELAY_MS)
  }

  return (
    <Panel id="pos-items" heading={CATALOG.heading}>
      <View className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field
          id="pos-barcode"
          label={CATALOG.barcodeLabel}
          hint={CATALOG.barcodeHint}
          value={barcode}
          onChange={(value) => page.setState({ barcode: value })}
          onEnter={() => void controller.scan()}
          inputRef={barcodeRef}
          autoFocus
          disabled={locked}
          error={scanMiss ? CATALOG.scanMiss(scanMiss) : null}
        />
        <Field id="pos-search" type="search" inputMode="search" label={CATALOG.searchLabel} placeholder={CATALOG.searchPlaceholder} value={searchText} onChange={onSearch} />
      </View>
      {catalogError ? (
        <StateBlock tone="error" title={CATALOG.failedTitle} body={errorMessage(catalogError.code)} action={<ActionButton label={PAGE.retry} onPress={() => void register.getState().search(searchText)} />} />
      ) : null}
      {catalogStatus === "loading" ? <Status>{CATALOG.loading}</Status> : null}
      {catalogStatus === "ready" && variants.length === 0 ? <StateBlock title={query.trim() ? CATALOG.emptyQuery(query.trim()) : CATALOG.emptyAll} /> : null}
      {variants.length > 0 ? (
        <List aria-label={CATALOG.heading} className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {variants.map((variant) => (
            <ListItem key={variant.variant_id} className="flex">
              <ItemTile variant={variant} disabled={cartBusy || locked} onAdd={() => void controller.add(variant.variant_id)} />
            </ListItem>
          ))}
        </List>
      ) : null}
    </Panel>
  )
}

const itemName = (variant: { product_title: string; variant_title: string | null }) =>
  variant.variant_title ? `${variant.product_title}, ${variant.variant_title}` : variant.product_title

function ItemTile({ variant, disabled, onAdd }: { variant: SquarePosCatalogVariant; disabled: boolean; onAdd: () => void }) {
  const name = itemName(variant)
  const out = variant.available_quantity !== null && variant.available_quantity <= 0
  const unpriced = variant.price === null
  return (
    <ActionTile
      disabled={disabled || unpriced}
      onPress={onAdd}
      label={CATALOG.addName(name)}
      title={variant.product_title}
      subtitle={variant.variant_title ?? variant.sku ?? ""}
      price={variant.price ? formatMoney(variant.price) : CATALOG.noPrice}
      stock={CATALOG.stock(variant.available_quantity)}
      warn={out}
    />
  )
}

/** One item as a button: title, variant, price, stock. The whole tile adds it. */
function ActionTile({ disabled, onPress, label, title, subtitle, price, stock, warn }: { disabled: boolean; onPress: () => void; label: string; title: string; subtitle: string; price: string; stock: string; warn: boolean }) {
  return (
    <Button
      onPress={onPress}
      disabled={disabled}
      aria-label={`${label}. ${price}. ${stock}.`}
      className={`w-full items-start gap-1 rounded-lg bg-ui-bg-base p-3 text-start shadow-borders-base hover:bg-ui-bg-base-hover disabled:cursor-not-allowed disabled:bg-ui-bg-disabled ${FOCUS}`}
    >
      <Text className="txt-compact-small-plus line-clamp-2 text-ui-fg-base">{title}</Text>
      {subtitle ? <Text className="txt-compact-xsmall line-clamp-1 text-ui-fg-subtle">{subtitle}</Text> : null}
      <Text className="txt-compact-small-plus mt-1 tabular-nums text-ui-fg-base">{price}</Text>
      <Text className={`txt-compact-xsmall ${warn ? "text-ui-tag-orange-text" : "text-ui-fg-muted"}`}>{stock}</Text>
    </Button>
  )
}

// ------------------------------------------------------------------ cart

function CartPanel({ page, register, controller }: Stores) {
  const cart = useStore(register, (s) => s.cart)
  const cartBusy = useStore(register, (s) => s.cartBusy)
  const cartError = useStore(register, (s) => s.cartError)
  const canDiscount = useStore(register, (s) => s.me?.permissions.includes("manual_discount") ?? false)
  const locked = useStore(register, (s) => s.sale !== "idle" && s.sale !== "failed")
  const promo = useStore(page, (s) => s.promo)
  const email = useStore(page, (s) => s.email)
  const exchangeEmail = useStore(page, (s) => s.exchangeEmail)
  const lines = cart?.lines ?? []
  const disabled = cartBusy || locked

  return (
    <Panel id="pos-sale" heading={CART.heading} busy={cartBusy}>
      {exchangeEmail ? <InlineMessage tone="muted">{CART.exchangeNote(exchangeEmail)}</InlineMessage> : null}
      {lines.length === 0 ? (
        <Paragraph className="txt-small text-ui-fg-subtle">{CART.empty}</Paragraph>
      ) : (
        <List aria-label={CART.heading} className="flex flex-col divide-y divide-ui-border-base">
          {lines.map((line) => {
            const name = itemName(line)
            return (
              <ListItem key={line.id} className="flex flex-col gap-2 py-3 first:pt-0">
                <View className="flex items-start justify-between gap-3">
                  <View className="flex min-w-0 flex-col">
                    <Text className="txt-compact-small-plus text-ui-fg-base">{line.product_title}</Text>
                    <Text className="txt-compact-xsmall text-ui-fg-subtle">{[line.variant_title, line.sku].filter(Boolean).join(" · ")}</Text>
                  </View>
                  <Text className="txt-compact-small-plus tabular-nums text-ui-fg-base">{formatMoney(line.total)}</Text>
                </View>
                <View className="flex items-center justify-between gap-2">
                  <View role="group" aria-label={CART.quantity(name, line.quantity)} className="flex items-center gap-1">
                    <ActionButton label="−" accessibleName={CART.fewer(name)} disabled={disabled || line.quantity <= 1} onPress={() => void register.getState().setQuantity(line.id, line.quantity - 1)} />
                    <Text aria-hidden className="txt-compact-small-plus w-8 text-center tabular-nums text-ui-fg-base">
                      {line.quantity}
                    </Text>
                    <ActionButton label="+" accessibleName={CART.more(name)} disabled={disabled || line.quantity >= 999} onPress={() => void register.getState().setQuantity(line.id, line.quantity + 1)} />
                  </View>
                  <ActionButton label={CART.remove} accessibleName={CART.removeName(name)} disabled={disabled} onPress={() => void register.getState().setQuantity(line.id, 0)} />
                </View>
              </ListItem>
            )
          })}
        </List>
      )}
      {cartBusy ? <Status>{CART.busy}</Status> : null}
      {cartError ? <InlineMessage tone="error">{errorMessage(cartError.code)}</InlineMessage> : null}

      {cart && lines.length > 0 ? (
        <>
          {canDiscount ? (
            <SmallForm label={CART.promoLabel} onSubmit={() => void controller.applyPromotion()}>
              <View className="flex items-end gap-2">
                <Field id="pos-promo" label={CART.promoLabel} value={promo} onChange={(value) => page.setState({ promo: value })} disabled={disabled} className="flex-1" />
                <ActionButton type="submit" label={CART.apply} disabled={disabled || !promo.trim()} />
              </View>
            </SmallForm>
          ) : (
            <Paragraph className="txt-compact-xsmall text-ui-fg-muted">{CART.promoNoPermission}</Paragraph>
          )}
          {cart.promo_codes.length > 0 ? (
            <List aria-label={CART.promoLabel} className="flex flex-wrap gap-2">
              {cart.promo_codes.map((code) => (
                <ListItem key={code} className="flex items-center gap-2">
                  <Text className="txt-compact-small font-mono text-ui-fg-base">{code}</Text>
                  {canDiscount ? <ActionButton label={CART.remove} accessibleName={CART.removePromo(code)} disabled={disabled} onPress={() => void register.getState().removePromotion(code)} /> : null}
                </ListItem>
              ))}
            </List>
          ) : null}
          <SmallForm label={CART.emailLabel} onSubmit={() => void controller.saveEmail()}>
            <View className="flex items-end gap-2">
              <Field
                id="pos-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                label={CART.emailLabel}
                hint={cart.customer?.email ? CART.emailSaved(cart.customer.email) : CART.emailHint}
                value={email}
                onChange={(value) => page.setState({ email: value })}
                disabled={disabled}
                className="flex-1"
              />
              <ActionButton type="submit" label={CART.saveEmail} disabled={disabled || !email.trim() || email.trim() === cart.customer?.email} />
            </View>
          </SmallForm>
          <View className="flex flex-col gap-1.5 border-t border-ui-border-base pt-3">
            <MoneyRow label={CART.subtotal} value={cart.subtotal} />
            {cart.discount_total.amount > 0 ? <MoneyRow label={CART.discount} value={{ ...cart.discount_total, amount: -cart.discount_total.amount }} /> : null}
            <MoneyRow label={CART.tax} value={cart.tax_total} />
            <MoneyRow label={CART.total} value={cart.total} strong />
          </View>
        </>
      ) : null}
    </Panel>
  )
}

// ------------------------------------------------------------------ tender

function useTenderView(register: StoreApi<RegisterState>) {
  const capabilities = useStore(register, (s) => s.capabilities)
  const devices = useStore(register, (s) => s.devices)
  const session = useStore(register, (s) => s.session)
  const me = useStore(register, (s) => s.me)
  return useMemo(() => {
    const permissions = me?.permissions ?? []
    const options = register.getState().tenderOptions("web")
    const split = canSplit({ capabilities, devices, session, permissions, platform: "web", mobileSdk: false })
    return { options, split }
  }, [register, capabilities, devices, session, me])
}

function TenderPanel({ page, register, registry }: { page: StoreApi<PosPageState>; register: StoreApi<RegisterState>; registry: MethodRegistry }) {
  const cart = useStore(register, (s) => s.cart)
  const sale = useStore(register, (s) => s.sale)
  const saleError = useStore(register, (s) => s.saleError)
  const checkout = useStore(register, (s) => s.checkout)
  const devices = useStore(register, (s) => s.devices)
  const webPayments = useStore(register, (s) => s.capabilities?.web_payments ?? null)
  const online = useStore(page, (s) => s.online)
  const chosen = useStore(page, (s) => s.tender)
  const cashTendered = useStore(page, (s) => s.cashTendered)
  const deviceId = useStore(page, (s) => s.deviceId)
  const split = useStore(page, (s) => s.split)
  const splitCashTendered = useStore(page, (s) => s.splitCashTendered)
  const tokenizing = useStore(page, (s) => s.tokenizing)
  const tokenError = useStore(page, (s) => s.tokenError)
  const cardReady = useStore(page, (s) => s.sdk.card.status === "ready")
  const giftReady = useStore(page, (s) => s.sdk.gift_card.status === "ready")
  const { options, split: splitAllowed } = useTenderView(register)

  if (!cart || cart.lines.length === 0) return null
  const total = cart.total
  const currency = cart.currency
  const enabled = options.filter((o) => o.enabled)
  const tender: TenderChoice | null = chosen === "split" ? (splitAllowed ? "split" : null) : chosen && enabled.some((o) => o.type === chosen) ? chosen : (enabled[0]?.type ?? null)
  const submitting = sale === "submitting" || tokenizing
  const splitParts = SPLITTABLE.filter((type) => enabled.some((o) => o.type === type))

  // What Charge needs before it can run; each check names its own problem.
  const cashMinor = parseMinor(cashTendered, currency)
  const cashProblem = tender === "cash" ? (!cashTendered.trim() ? "" : cashMinor === null ? TENDER.amountInvalid : cashMinor < total.amount ? TENDER.cashShort : null) : null
  const minorOf = (type: SplitTender) => (splitParts.includes(type) && split[type].trim() ? parseMinor(split[type], currency) : 0)
  const splitMinor: Record<SplitTender, number | null> = { card: minorOf("card"), cash: minorOf("cash"), gift_card: minorOf("gift_card") }
  const splitInvalid = splitParts.some((type) => splitMinor[type] === null)
  const splitSum = splitParts.reduce((sum, type) => sum + (splitMinor[type] ?? 0), 0)
  const remaining = total.amount - splitSum
  const splitCashMinor = parseMinor(splitCashTendered, currency)
  const splitCashPart = splitMinor.cash ?? 0
  const splitCashProblem = splitCashPart > 0 && (splitCashMinor === null || splitCashMinor < splitCashPart)
  const needsCard = tender === "card" || (tender === "split" && (splitMinor.card ?? 0) > 0)
  const needsGift = tender === "gift_card" || (tender === "split" && (splitMinor.gift_card ?? 0) > 0)

  const ready =
    online &&
    !submitting &&
    tender !== null &&
    (tender === "card" ? cardReady : true) &&
    (tender === "gift_card" ? giftReady : true) &&
    (tender === "cash" ? cashProblem === null && cashMinor !== null : true) &&
    (tender === "terminal" ? devices.some((d) => d.id === deviceId) : true) &&
    (tender === "split" ? !splitInvalid && remaining === 0 && !splitCashProblem && (!needsCard || cardReady) && (!needsGift || giftReady) : true)

  async function charge() {
    if (!ready || !tender) return
    page.setState({ tokenError: null })
    const run = register.getState().pay
    if (tender === "cash" && cashMinor !== null) return run([{ type: "cash", amount_tendered_minor: cashMinor }])
    if (tender === "terminal") return run([{ type: "terminal", device_id: deviceId }])
    if (tender === "mobile_payments_sdk") return
    page.setState({ tokenizing: true })
    try {
      if (tender === "card" || tender === "gift_card") {
        const result = await tokenize(registry.current[tender])
        if (!result.ok) return page.setState({ tokenError: result.message })
        return await run([{ type: tender, source_id: result.token }])
      }
      const tenders: SquarePosTender[] = []
      for (const type of splitParts) {
        const amount = splitMinor[type] ?? 0
        if (amount <= 0) continue
        if (type === "cash") {
          tenders.push({ type: "cash", amount_tendered_minor: splitCashMinor ?? amount, amount_minor: amount })
          continue
        }
        const result = await tokenize(registry.current[type])
        if (!result.ok) return page.setState({ tokenError: result.message })
        tenders.push({ type, source_id: result.token, amount_minor: amount })
      }
      await run(tenders)
    } finally {
      page.setState({ tokenizing: false })
    }
  }

  const failure =
    sale !== "failed" ? null : saleError ? errorMessage(saleError.code) : checkout?.status === "canceled" ? TENDER.canceled : checkout?.status === "failed" ? errorMessage("payment_declined") : null

  return (
    <Panel id="pos-payment" heading={TENDER.heading} busy={submitting}>
      {failure ? (
        <StateBlock tone="error" title={TENDER.failedTitle} body={failure} extra={checkout?.failure_code ? TENDER.declinedCode(checkout.failure_code) : undefined} />
      ) : null}
      <Fieldset className="flex flex-col gap-2" disabled={submitting}>
        <Legend className="txt-compact-small-plus mb-1 text-ui-fg-base">{TENDER.legend}</Legend>
        {options.map((option) => (
          <TenderRadio
            key={option.type}
            value={option.type}
            label={TENDER_LABEL[option.type]}
            enabled={option.enabled}
            reason={option.block ? tenderReason(option.block, option.missingScopes) : null}
            checked={tender === option.type}
            onSelect={() => page.setState({ tender: option.type, tokenError: null })}
          />
        ))}
        {splitAllowed ? (
          <TenderRadio value="split" label={TENDER.split} enabled reason={null} checked={tender === "split"} onSelect={() => page.setState({ tender: "split", tokenError: null })} />
        ) : null}
      </Fieldset>
      {enabled.length === 0 ? <Paragraph className="txt-small text-ui-fg-subtle">{TENDER.noneAvailable}</Paragraph> : null}

      {(tender === "card" || (tender === "split" && splitParts.includes("card"))) && webPayments ? <SquareMethodHost method="card" webPayments={webPayments} page={page} registry={registry} /> : null}
      {(tender === "gift_card" || (tender === "split" && splitParts.includes("gift_card"))) && webPayments ? (
        <SquareMethodHost method="gift_card" webPayments={webPayments} page={page} registry={registry} />
      ) : null}

      {tender === "cash" ? (
        <Field
          id="pos-cash"
          label={TENDER.cashLabel}
          hint={TENDER.cashHint}
          inputMode="decimal"
          value={cashTendered}
          onChange={(value) => page.setState({ cashTendered: value })}
          onEnter={() => void charge()}
          error={cashProblem || null}
        />
      ) : null}

      {tender === "terminal" ? (
        <SelectField
          id="pos-device"
          label={TENDER.deviceLabel}
          value={deviceId}
          onChange={(value) => page.setState({ deviceId: value })}
          options={devices.map((d) => ({ value: d.id, label: d.name ?? d.id }))}
        />
      ) : null}

      {tender === "split" ? (
        <View className="flex flex-col gap-3">
          <Paragraph className="txt-small text-ui-fg-subtle">{TENDER.splitHint}</Paragraph>
          {splitParts.map((type) => (
            <Field
              key={type}
              id={`pos-split-${type}`}
              label={TENDER.splitAmount(TENDER_LABEL[type])}
              inputMode="decimal"
              value={split[type]}
              onChange={(value) => page.setState((s) => ({ split: { ...s.split, [type]: value } }))}
              error={splitMinor[type] === null ? TENDER.amountInvalid : null}
            />
          ))}
          {splitCashPart > 0 ? (
            <Field
              id="pos-split-cash-tendered"
              label={TENDER.splitCashTendered}
              inputMode="decimal"
              value={splitCashTendered}
              onChange={(value) => page.setState({ splitCashTendered: value })}
              error={splitCashTendered.trim() && splitCashProblem ? (splitCashMinor === null ? TENDER.amountInvalid : TENDER.cashShort) : null}
            />
          ) : null}
          <Text role="status" className={`txt-compact-small-plus tabular-nums ${remaining === 0 ? "text-ui-fg-base" : "text-ui-tag-orange-text"}`}>
            {TENDER.remaining(formatMoney({ amount: remaining, currency }))}
          </Text>
        </View>
      ) : null}

      {tokenError ? <InlineMessage tone="error">{tokenError}</InlineMessage> : null}
      <ActionButton variant="primary" wide label={TENDER.charge(formatMoney(total))} busyLabel={TENDER.charging} busy={submitting} disabled={!ready} onPress={() => void charge()} />
    </Panel>
  )
}

/** One way to pay. An unavailable one stays listed, disabled, with the server's reason under it. */
function TenderRadio({ value, label, enabled, reason, checked, onSelect }: { value: TenderChoice; label: string; enabled: boolean; reason: string | null; checked: boolean; onSelect: () => void }) {
  const id = `pos-tender-${value}`
  return (
    <View className="flex min-h-11 items-start gap-3 rounded-md px-1 py-2">
      <Input
        id={id}
        type="radio"
        name="pos-tender"
        value={value}
        checked={checked}
        disabled={!enabled}
        onChange={onSelect}
        aria-describedby={reason ? `${id}-reason` : undefined}
        className="mt-0.5 size-5 accent-ui-fg-base disabled:cursor-not-allowed"
      />
      <View className="flex min-w-0 flex-col">
        <Label htmlFor={id} className={`txt-compact-small-plus ${enabled ? "text-ui-fg-base" : "text-ui-fg-disabled"}`}>
          {label}
        </Label>
        {reason ? (
          <Text id={`${id}-reason`} className="txt-compact-xsmall text-ui-fg-subtle">
            {reason}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

// ------------------------------------------------------------------ awaiting Terminal

function AwaitingPanel({ page, register }: { page: StoreApi<PosPageState>; register: StoreApi<RegisterState> }) {
  const checkout = useStore(register, (s) => s.checkout)
  const saleError = useStore(register, (s) => s.saleError)
  const canVoid = useStore(register, (s) => s.me?.permissions.includes("void") ?? false)
  const deviceId = useStore(page, (s) => s.deviceId)
  const deviceName = useStore(register, (s) => s.devices.find((d) => d.id === deviceId)?.name ?? null)
  const online = useStore(page, (s) => s.online)
  const inFlight = useRef(false)
  const checkoutId = checkout?.id ?? null

  useEffect(() => {
    if (!online || !checkoutId) return
    const timer = setInterval(() => {
      if (inFlight.current) return
      inFlight.current = true
      void register
        .getState()
        .verify()
        .finally(() => {
          inFlight.current = false
        })
    }, VERIFY_EVERY_MS)
    return () => clearInterval(timer)
  }, [online, checkoutId, register])

  if (!checkout) return null
  return (
    <Panel id="pos-waiting" heading={TENDER.heading}>
      <View role="status" aria-live="polite" className="flex flex-col gap-1">
        <Text className="txt-compact-medium-plus text-ui-fg-base">{TENDER.waiting(formatMoney(checkout.total), deviceName ?? TENDER.unknownDevice)}</Text>
        <Paragraph className="txt-small text-ui-fg-subtle">{TENDER.waitingHint}</Paragraph>
      </View>
      {saleError ? <InlineMessage tone="error">{errorMessage(saleError.code)}</InlineMessage> : null}
      {canVoid ? (
        <ActionButton label={TENDER.cancelWaiting} disabled={!online} onPress={() => void register.getState().cancelAwaiting()} />
      ) : (
        <Paragraph className="txt-compact-xsmall text-ui-fg-muted">{TENDER.cancelNoPermission}</Paragraph>
      )}
    </Panel>
  )
}

// ------------------------------------------------------------------ receipt

function ReceiptPanel({ register, onNewSale }: { register: StoreApi<RegisterState>; onNewSale: () => void }) {
  const checkout = useStore(register, (s) => s.checkout)
  if (!checkout) return null
  return (
    <Panel id="pos-receipt" heading={RECEIPT.heading}>
      <View role="status" className="flex items-baseline justify-between gap-3">
        <Text className="txt-compact-small-plus text-ui-fg-base">{CHECKOUT_STATUS_LABEL[checkout.status]}</Text>
        <Text className="txt-xlarge-plus tabular-nums text-ui-fg-base">{formatMoney(checkout.total)}</Text>
      </View>
      <PaymentList checkout={checkout} />
      <View className="flex flex-col gap-0.5">
        <Text className="txt-compact-xsmall text-ui-fg-subtle">{RECEIPT.order}</Text>
        {checkout.medusa_order_id ? (
          <Text className="txt-compact-small break-all font-mono text-ui-fg-base">{checkout.medusa_order_id}</Text>
        ) : (
          <Text className="txt-compact-small text-ui-fg-subtle">{RECEIPT.orderPending}</Text>
        )}
      </View>
      <ActionButton variant="primary" wide label={RECEIPT.newSale} onPress={onNewSale} />
    </Panel>
  )
}

/** Each Square payment of a checkout: tender, card brand and last 4, amount, cash and change, receipt link. */
export function PaymentList({ checkout }: { checkout: SquarePosCheckout }) {
  return (
    <List aria-label={RECEIPT.heading} className="flex flex-col divide-y divide-ui-border-base">
      {checkout.payments.map((payment) => {
        const card = payment.card_brand || payment.last_4 ? RECEIPT.card(payment.card_brand, payment.last_4) : null
        return (
          <ListItem key={payment.square_payment_id} className="flex flex-col gap-1 py-2">
            <View className="flex items-baseline justify-between gap-3">
              <Text className="txt-compact-small-plus text-ui-fg-base">{card ? `${TENDER_LABEL[payment.tender_type]}, ${card}` : TENDER_LABEL[payment.tender_type]}</Text>
              <Text className="txt-compact-small tabular-nums text-ui-fg-base">{formatMoney(payment.amount)}</Text>
            </View>
            {payment.amount_tendered ? <Text className="txt-compact-xsmall text-ui-fg-subtle">{RECEIPT.tendered(formatMoney(payment.amount_tendered))}</Text> : null}
            {payment.change_due ? <Text className="txt-compact-small-plus text-ui-fg-base">{RECEIPT.changeDue(formatMoney(payment.change_due))}</Text> : null}
            {payment.receipt_url ? (
              <Link
                href={payment.receipt_url}
                target="_blank"
                rel="noreferrer"
                aria-label={RECEIPT.receiptLinkName(TENDER_LABEL[payment.tender_type], formatMoney(payment.amount))}
                className={`txt-compact-small self-start text-ui-fg-interactive underline underline-offset-2 hover:text-ui-fg-interactive-hover ${FOCUS}`}
              >
                {RECEIPT.receiptLink}
              </Link>
            ) : null}
          </ListItem>
        )
      })}
    </List>
  )
}
