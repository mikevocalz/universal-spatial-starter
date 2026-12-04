// State for the Point of Sale page that the shared register store does not
// hold: the chosen section, the online flag, every form field, and the loads
// of the admin sections. One vanilla Zustand store per mounted page
// (useInstanceStore); the register itself is the shared core's store
// (createRegisterStore). Nothing here prices, totals or decides a payment.
import type { useInstanceStore } from "@acme/ui/use-instance-store"

import type {
  MoneyMinor,
  SquarePosCart,
  SquarePosCashDrawerShiftListResponse,
  SquarePosCashMovementListResponse,
  SquarePosCheckout,
  SquarePosCheckoutListResponse,
  SquarePosDeviceListResponse,
  SquarePosRefund,
  SquarePosRegisterSessionListResponse,
  SquarePosRole,
  SquarePosStaffListResponse,
  SquarePosTenderType,
} from "../../../../../../packages/commerce/square-pos/contract"
import type { RegisterState } from "../../../../../../packages/commerce/square-pos/register-store"
import type { SyncLocation } from "../square/sync-api"
import { asRequestError, loadPosLocations, newKey, type Remote, type SquarePosClient, type SquarePosRequestError } from "./pos-api"
import type { SectionId } from "./pos-copy"

/** The kit's instance store type (apps/medusa does not depend on zustand directly). */
export type StoreApi<S> = ReturnType<typeof useInstanceStore<S>>

export type TenderChoice = SquarePosTenderType | "split"
export type SdkMethod = "card" | "gift_card"
export type SplitTender = "card" | "cash" | "gift_card"

export interface SdkState {
  status: "idle" | "loading" | "ready" | "error"
  message: string | null
}

export const TRANSACTIONS_PAGE = 25

export interface PosPageState {
  section: SectionId
  online: boolean
  locations: Remote<SyncLocation[]>
  registerDraft: string

  barcode: string
  searchText: string
  promo: string
  email: string
  /** Set by "Refund and start exchange": added to the next sale's cart with its first item. */
  exchangeEmail: string | null
  tender: TenderChoice | null
  cashTendered: string
  deviceId: string
  split: Record<SplitTender, string>
  splitCashTendered: string
  sdk: Record<SdkMethod, SdkState>
  /** Bumped by "Try again" on a failed card entry, so the SDK effect runs again. */
  sdkAttempt: number
  tokenizing: boolean
  tokenError: string | null

  txOffset: number
  txList: Remote<SquarePosCheckoutListResponse>
  txSelected: string | null
  txDetail: Remote<SquarePosCheckout>
  txCart: Remote<SquarePosCart>
  txRefunds: SquarePosRefund[]
  refundAmount: string
  refundReason: string
  refundRegister: string
  /** One key per logical refund attempt: kept for a retry with unchanged fields. */
  refundKey: string | null
  refundBusy: boolean
  /** Set by a submit with a missing reason, so the error shows only after an attempt. */
  refundReasonTouched: boolean
  refundError: SquarePosRequestError | null
  refundDone: MoneyMinor | null

  drawerFloat: string
  moveType: "paid_in" | "paid_out"
  moveAmount: string
  moveReason: string
  counted: string
  closeNote: string
  drawerBusy: "open" | "move" | "close" | null
  drawerMessage: "recorded" | null
  history: Remote<SquarePosRegisterSessionListResponse>
  historySelected: string | null
  movements: Remote<SquarePosCashMovementListResponse>
  shifts: Remote<SquarePosCashDrawerShiftListResponse>

  devices: Remote<SquarePosDeviceListResponse>

  staff: Remote<SquarePosStaffListResponse>
  staffDraft: Readonly<Record<string, SquarePosRole>>
  staffBusy: string | null
  staffConfirm: string | null
  staffError: SquarePosRequestError | null
  staffMessage: { kind: "saved" | "removed"; name: string } | null
}

export function initialPosState(): PosPageState {
  return {
    section: "register",
    online: typeof navigator === "undefined" ? true : navigator.onLine,
    locations: { status: "idle" },
    registerDraft: "register-1",
    barcode: "",
    searchText: "",
    promo: "",
    email: "",
    exchangeEmail: null,
    tender: null,
    cashTendered: "",
    deviceId: "",
    split: { card: "", cash: "", gift_card: "" },
    splitCashTendered: "",
    sdk: { card: { status: "idle", message: null }, gift_card: { status: "idle", message: null } },
    sdkAttempt: 0,
    tokenizing: false,
    tokenError: null,
    txOffset: 0,
    txList: { status: "idle" },
    txSelected: null,
    txDetail: { status: "idle" },
    txCart: { status: "idle" },
    txRefunds: [],
    refundAmount: "",
    refundReason: "",
    refundRegister: "",
    refundKey: null,
    refundBusy: false,
    refundReasonTouched: false,
    refundError: null,
    refundDone: null,
    drawerFloat: "",
    moveType: "paid_in",
    moveAmount: "",
    moveReason: "",
    counted: "",
    closeNote: "",
    drawerBusy: null,
    drawerMessage: null,
    history: { status: "idle" },
    historySelected: null,
    movements: { status: "idle" },
    shifts: { status: "idle" },
    devices: { status: "idle" },
    staff: { status: "idle" },
    staffDraft: {},
    staffBusy: null,
    staffConfirm: null,
    staffError: null,
    staffMessage: null,
  }
}

const previousOf = <T>(remote: Remote<T>): T | null =>
  remote.status === "ready" ? remote.data : remote.status === "idle" ? null : remote.previous

/** Fields cleared when a new sale starts or the location changes. */
const saleFields = (): Pick<PosPageState, "barcode" | "promo" | "email" | "tender" | "cashTendered" | "split" | "splitCashTendered" | "tokenError"> => ({
  barcode: "",
  promo: "",
  email: "",
  tender: null,
  cashTendered: "",
  split: { card: "", cash: "", gift_card: "" },
  splitCashTendered: "",
  tokenError: null,
})

/** Reasons after which the same refund key is safe to send again: nothing was decided. */
const RETRY_SAME_KEY = new Set(["network", "square_unavailable", "unknown"])

export function posController(page: StoreApi<PosPageState>, register: StoreApi<RegisterState>, client: SquarePosClient) {
  const set = page.setState
  const get = page.getState
  const reg = () => register.getState()

  // Answers for a location the staff member has since left are dropped.
  let generation = 0

  /** Runs one read into a Remote field: loading keeps the previous data, a failure keeps it too. */
  async function load<T>(read: (s: PosPageState) => Remote<T>, write: (remote: Remote<T>) => Partial<PosPageState>, run: () => Promise<T>): Promise<T | null> {
    const ticket = generation
    const previous = previousOf(read(get()))
    set(write({ status: "loading", previous }))
    try {
      const data = await run()
      if (ticket === generation) set(write({ status: "ready", data }))
      return data
    } catch (error) {
      if (ticket === generation) set(write({ status: "failed", error: asRequestError(error), previous }))
      return null
    }
  }

  const locationId = () => reg().locationId

  async function applyExchangeEmail() {
    const email = get().exchangeEmail
    if (!email || !reg().cart) return
    if (await reg().setCustomerEmail(email)) set({ exchangeEmail: null, email })
  }

  const controller = {
    setOnline: (online: boolean) => set({ online }),
    selectSection(section: SectionId) {
      set({ section })
      void controller.loadSection(section)
    },
    patch: (fields: Partial<PosPageState>) => set(fields),

    async loadLocations() {
      const rows = await load((s) => s.locations, (locations) => ({ locations }), loadPosLocations)
      const first = rows?.[0]
      if (first && !locationId()) await controller.selectLocation(first.square_location_id)
    },

    /** Opens the register on a cart another screen built, such as box-office tickets held in it. */
    async resumeHandoff(squareLocationId: string, cartId: string) {
      await load((s) => s.locations, (locations) => ({ locations }), loadPosLocations)
      await controller.selectLocation(squareLocationId)
      set({ section: "register" })
      await reg().resumeCart(cartId)
    },

    async selectLocation(id: string) {
      generation += 1
      set({
        ...saleFields(),
        searchText: "",
        exchangeEmail: null,
        deviceId: "",
        txOffset: 0,
        txList: { status: "idle" },
        txSelected: null,
        txDetail: { status: "idle" },
        txCart: { status: "idle" },
        txRefunds: [],
        history: { status: "idle" },
        historySelected: null,
        movements: { status: "idle" },
        shifts: { status: "idle" },
        devices: { status: "idle" },
        staff: { status: "idle" },
        staffDraft: {},
        staffConfirm: null,
        staffMessage: null,
        staffError: null,
        drawerMessage: null,
      })
      await reg().selectLocation(id)
      const firstDevice = reg().devices[0]
      if (firstDevice) set({ deviceId: firstDevice.id })
      await controller.loadSection(get().section)
    },

    async useRegister() {
      const id = get().registerDraft.trim()
      if (!id || id === reg().registerId) return
      await reg().selectRegister(id)
      if (get().section === "registers") await controller.loadHistory()
    },

    async loadSection(section: SectionId) {
      if (!locationId() || reg().status !== "ready") return
      if (section === "transactions" && get().txList.status === "idle") await controller.loadTransactions(get().txOffset)
      if (section === "registers" && get().history.status === "idle") await Promise.all([controller.loadHistory(), controller.loadShifts()])
      if (section === "devices" && get().devices.status === "idle") await controller.loadDevices()
      if (section === "staff" && get().staff.status === "idle") await controller.loadStaff()
    },

    // ---------------------------------------------------------------- register

    async scan(): Promise<boolean> {
      const code = get().barcode.trim()
      if (!code) return false
      const added = await reg().scan(code)
      if (added) {
        set({ barcode: "" })
        await applyExchangeEmail()
      }
      return added
    },

    async add(variantId: string) {
      await reg().add(variantId)
      await applyExchangeEmail()
    },

    async applyPromotion() {
      const code = get().promo.trim()
      if (code && (await reg().applyPromotion(code))) set({ promo: "" })
    },

    async saveEmail() {
      const email = get().email.trim()
      if (email) await reg().setCustomerEmail(email)
    },

    newSale() {
      reg().newSale()
      set({ ...saleFields() })
    },

    // ---------------------------------------------------------------- transactions

    async loadTransactions(offset: number) {
      const id = locationId()
      if (!id) return
      set({ txOffset: offset })
      await load((s) => s.txList, (txList) => ({ txList }), () => client.checkouts({ square_location_id: id, limit: TRANSACTIONS_PAGE, offset }))
    },

    async openTransaction(checkoutId: string) {
      set({
        txSelected: checkoutId,
        txRefunds: [],
        refundAmount: "",
        refundReason: "",
        refundRegister: reg().registerId,
        refundKey: null,
        refundReasonTouched: false,
        refundError: null,
        refundDone: null,
        txCart: { status: "idle" },
      })
      const detail = await load((s) => s.txDetail, (txDetail) => ({ txDetail }), async () => (await client.checkout(checkoutId)).checkout)
      if (detail && get().txSelected === checkoutId) await load((s) => s.txCart, (txCart) => ({ txCart }), async () => (await client.cart(detail.cart_id)).cart)
    },

    closeTransaction: () => set({ txSelected: null, txDetail: { status: "idle" }, txCart: { status: "idle" } }),

    /** Any edit to the refund form is a new logical attempt. */
    editRefund(fields: Partial<Pick<PosPageState, "refundAmount" | "refundReason" | "refundRegister">>) {
      set({ ...fields, refundKey: null, refundError: null, refundDone: null })
    },

    async refund(input: { amountMinor: number | undefined; reason: string; registerId: string | undefined; exchange: boolean }) {
      const state = get()
      const detail = state.txDetail.status === "ready" ? state.txDetail.data : null
      if (!detail || state.refundBusy) return
      const key = state.refundKey ?? newKey()
      set({ refundBusy: true, refundError: null, refundDone: null, refundKey: key })
      try {
        const reply = await client.refund(detail.id, {
          reason: input.reason,
          idempotency_key: key,
          ...(input.amountMinor === undefined ? {} : { amount_minor: input.amountMinor }),
          ...(input.registerId ? { register_id: input.registerId } : {}),
        })
        const refunded: MoneyMinor = { amount: reply.refunds.reduce((sum, item) => sum + item.amount.amount, 0), currency: reply.checkout.total.currency }
        set({
          refundBusy: false,
          refundKey: null,
          refundAmount: "",
          refundReason: "",
          txDetail: { status: "ready", data: reply.checkout },
          txRefunds: [...reply.refunds, ...get().txRefunds],
          refundDone: refunded,
          txList: { status: "idle" },
        })
        if (input.exchange) {
          const cart = get().txCart
          const email = cart.status === "ready" ? cart.data.customer?.email ?? null : null
          controller.newSale()
          set({ exchangeEmail: email, section: "register" })
        } else {
          void controller.loadTransactions(get().txOffset)
        }
      } catch (error) {
        const failure = asRequestError(error)
        set({ refundBusy: false, refundError: failure, refundKey: RETRY_SAME_KEY.has(failure.code) ? key : null })
      }
    },

    // ---------------------------------------------------------------- registers

    async openRegister(floatMinor: number) {
      set({ drawerBusy: "open", drawerMessage: null })
      const ok = await reg().openRegister(floatMinor)
      set({ drawerBusy: null, ...(ok ? { drawerFloat: "" } : {}) })
      if (ok) void controller.loadHistory()
    },

    async moveCash(amountMinor: number, reason: string) {
      set({ drawerBusy: "move", drawerMessage: null })
      const ok = await reg().moveCash(get().moveType, amountMinor, reason)
      set({ drawerBusy: null, ...(ok ? { moveAmount: "", moveReason: "", drawerMessage: "recorded" } : {}) })
      if (ok && get().historySelected === reg().session?.id) void controller.loadMovements(get().historySelected ?? "")
    },

    async closeRegister(countedMinor: number, note: string) {
      set({ drawerBusy: "close", drawerMessage: null })
      const ok = await reg().closeRegister(countedMinor, note)
      set({ drawerBusy: null, ...(ok ? { counted: "", closeNote: "" } : {}) })
      if (ok) void controller.loadHistory()
    },

    async loadHistory() {
      const id = locationId()
      if (!id) return
      await load((s) => s.history, (history) => ({ history }), () => client.sessions({ square_location_id: id, register_id: reg().registerId, limit: 25 }))
    },

    async loadMovements(sessionId: string) {
      if (!sessionId) return
      set({ historySelected: sessionId })
      await load((s) => s.movements, (movements) => ({ movements }), () => client.movements(sessionId))
    },

    async loadShifts() {
      const id = locationId()
      const enabled = reg().capabilities?.capabilities.find((c) => c.name === "cash_drawer_shifts")?.enabled ?? false
      if (!id || !enabled) return
      await load((s) => s.shifts, (shifts) => ({ shifts }), () => client.drawerShifts({ square_location_id: id }))
    },

    // ---------------------------------------------------------------- devices and staff

    async loadDevices() {
      const id = locationId()
      const enabled = reg().capabilities?.capabilities.find((c) => c.name === "payments_terminal")?.enabled ?? false
      if (!id || !enabled) return
      await load((s) => s.devices, (devices) => ({ devices }), () => client.devices(id))
    },

    async loadStaff() {
      const id = locationId()
      if (!id || !reg().me?.permissions.includes("manage_staff")) return
      const reply = await load((s) => s.staff, (staff) => ({ staff }), () => client.staff(id))
      if (reply) set({ staffDraft: Object.fromEntries(reply.staff.map((row) => [row.user_id, row.role])) })
    },

    async setRole(userId: string, role: SquarePosRole | null, name: string) {
      const id = locationId()
      if (!id) return
      set({ staffBusy: userId, staffError: null, staffMessage: null, staffConfirm: null })
      try {
        await client.setStaffRole(userId, { square_location_id: id, role })
        set({ staffBusy: null, staffMessage: { kind: role ? "saved" : "removed", name } })
        await controller.loadStaff()
      } catch (error) {
        set({ staffBusy: null, staffError: asRequestError(error) })
      }
    },
  }
  return controller
}

export type PosController = ReturnType<typeof posController>
