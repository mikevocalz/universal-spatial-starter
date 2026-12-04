// Strings the Point of Sale page adds on top of the shared register copy
// (packages/commerce/square-pos/copy.ts: tender labels and reasons, error
// messages, checkout status labels, money formatting). Both are listed in
// docs/design/square/pos-register/copy.md. Sentence case, plain verbs.
import type { SquareCapability, SquarePosCashMovement, SquarePosRefundStatus, SquarePosRole } from "../../../../../../packages/commerce/square-pos/contract"
import { tenderReason } from "../../../../../../packages/commerce/square-pos/copy"

export type SectionId = "register" | "transactions" | "registers" | "devices" | "staff"

export const SECTIONS: readonly { value: SectionId; label: string }[] = [
  { value: "register", label: "Register" },
  { value: "transactions", label: "Transactions" },
  { value: "registers", label: "Registers & cash drawers" },
  { value: "devices", label: "Devices" },
  { value: "staff", label: "Staff" },
]

export const ROLE_LABEL: Readonly<Record<SquarePosRole, string>> = { manager: "Manager", cashier: "Cashier", viewer: "Viewer" }

export const PAGE = {
  title: "Point of Sale",
  intro: "Sell at the showroom counter, look up and refund sales, and run the cash drawer. Medusa prices every sale and Square takes the payment.",
  sandbox: "Sandbox",
  locationLabel: "Square location",
  registerLabel: "Register",
  useRegister: "Use register",
  sectionsName: "Point of Sale sections",
  sectionLabel: "Section",
  role: (role: SquarePosRole) => `Your POS role: ${ROLE_LABEL[role]}`,
  retry: "Try again",
  loading: "Loading…",
} as const

export const LOCATIONS = {
  loading: "Loading locations…",
  failedTitle: "Locations did not load",
  emptyTitle: "No Square location is mapped yet",
  emptyBody: "Map a Square location to a Medusa stock location in Square sync, then come back here.",
} as const

export const REGISTER_LOAD = {
  loading: "Loading the register…",
  failedTitle: "The register did not load",
  noRoleTitle: "You have no POS role at this location",
  noRoleBody: "Ask a POS manager to give you a role in the Staff section.",
} as const

export const SESSION = {
  open: (time: string) => `Register open since ${time}`,
  closed: "Register closed. Open it in Registers & cash drawers to take cash.",
  off: "Register sessions are not enabled for this location.",
} as const

export const BANNER = {
  offlineTitle: "Offline",
  terminalRunning: "A Square Terminal payment that already started keeps running on the device. Check the device when the connection returns.",
  notConnectedTitle: "Square is not connected",
} as const

export const CATALOG = {
  heading: "Items",
  barcodeLabel: "Scan or type a barcode",
  barcodeHint: "Press Enter to add it to the sale.",
  searchLabel: "Search items",
  searchPlaceholder: "Title, SKU or barcode",
  loading: "Loading items…",
  emptyAll: "No items at this location yet.",
  emptyQuery: (query: string) => `No items match “${query}”.`,
  scanMiss: (code: string) => `No single item has the code ${code}. Pick it from the list.`,
  stock: (quantity: number | null) => (quantity === null ? "Stock not tracked" : quantity <= 0 ? "Out of stock" : `${quantity} in stock`),
  noPrice: "No price at this location",
  addName: (title: string) => `Add ${title} to the sale`,
  failedTitle: "Items did not load",
} as const

export const CART = {
  heading: "Sale",
  empty: "Scan an item or pick one from the list to start a sale.",
  busy: "Updating the sale…",
  fewer: (name: string) => `One fewer ${name}`,
  more: (name: string) => `One more ${name}`,
  quantity: (name: string, quantity: number) => `${quantity} × ${name}`,
  remove: "Remove",
  removeName: (name: string) => `Remove ${name}`,
  promoLabel: "Promo code",
  apply: "Apply",
  promoNoPermission: "Your POS role cannot add promo codes.",
  removePromo: (code: string) => `Remove promo code ${code}`,
  emailLabel: "Customer email",
  emailHint: "For the receipt and to link the sale to a customer.",
  saveEmail: "Save email",
  emailSaved: (email: string) => `On this sale: ${email}`,
  subtotal: "Subtotal",
  discount: "Discount",
  tax: "Tax",
  total: "Total",
  exchangeNote: (email: string) => `Exchange for ${email}. The email is added to this sale with the first item.`,
} as const

export const TENDER = {
  heading: "Payment",
  legend: "How the customer pays",
  split: "Split payment",
  charge: (amount: string) => `Charge ${amount}`,
  charging: "Charging…",
  cardHost: "Card details",
  giftCardHost: "Gift card number",
  cardLoading: "Loading card entry…",
  cardFailedTitle: "Card entry did not load",
  cashLabel: "Cash handed over",
  cashHint: "Type the amount the customer gave you. The change comes back from the server.",
  cashShort: "That is less than the total.",
  amountInvalid: "Type an amount like 25 or 25.50.",
  deviceLabel: "Square Terminal",
  waiting: (amount: string, device: string) => `Waiting for ${amount} on ${device}.`,
  waitingHint: "The customer pays on the Terminal. This screen checks with Square every 3 seconds.",
  cancelWaiting: "Cancel payment",
  cancelNoPermission: "To stop it, cancel on the Terminal or ask a POS manager to cancel it here.",
  declinedCode: (code: string) => `Square's reason: ${code}`,
  failedTitle: "Payment not taken",
  canceled: "The payment was canceled before it was taken. Nothing was charged.",
  splitHint: "Type how much each way pays. The parts must add up to the total exactly.",
  splitAmount: (label: string) => `${label} amount`,
  remaining: (amount: string) => `Remaining ${amount}`,
  splitCashTendered: "Cash handed over for the cash part",
  noneAvailable: "No way to pay is available here. The reasons are listed above.",
  unknownDevice: "the Terminal",
} as const

export const RECEIPT = {
  heading: "Payment taken",
  card: (brand: string | null, last4: string | null) => [brand, last4 ? `ending ${last4}` : null].filter(Boolean).join(" "),
  tendered: (amount: string) => `Cash handed over ${amount}`,
  changeDue: (amount: string) => `Change due ${amount}`,
  receiptLink: "Square receipt",
  receiptLinkName: (tender: string, amount: string) => `Square receipt for the ${tender} payment of ${amount}`,
  order: "Medusa order",
  orderPending: "Medusa is creating the order.",
  newSale: "New sale",
} as const

export const TRANSACTIONS = {
  heading: "Sales",
  caption: "Sales at this location, newest first",
  time: "Time",
  status: "Status",
  total: "Total",
  tenders: "Paid with",
  actions: "Actions",
  view: "View",
  viewName: (time: string) => `View sale from ${time}`,
  emptyTitle: "No sales yet",
  emptyBody: "Sales taken at this location appear here.",
  detailHeading: "Sale",
  close: "Close",
  itemsSold: "Items sold",
  itemsFailed: "The items of this sale could not be read.",
  payments: "Payments",
  refunds: "Refunds from this page",
  refunded: "Refunded",
  tax: "Tax",
  discount: "Discount",
  refundHeading: "Refund",
  amountLabel: "Amount",
  amountHint: (left: string) => `Leave empty to refund everything left (${left}).`,
  reasonLabel: "Reason",
  reasonHint: "Shown on the Square refund. Up to 192 characters.",
  reasonRequired: "Add a reason.",
  registerLabel: "Register paying out the cash",
  registerHint: "This sale was paid partly in cash, so the refund comes out of a register.",
  refund: (amount: string | null) => (amount ? `Refund ${amount}` : "Refund everything left"),
  refunding: "Refunding…",
  exchange: "Refund and start exchange",
  exchangeHint: "Refunds the amount, then opens a new sale for the same customer.",
  noPermission: "Your POS role cannot refund. Ask a POS manager.",
  fullyRefunded: "This sale is fully refunded.",
  notPaid: "Only paid sales can be refunded.",
  done: (amount: string) => `Refunded ${amount}.`,
  reload: "Reload",
  reloadName: "Reload sales",
  previous: "Previous",
  next: "Next",
  range: (from: number, to: number, count: number) => `${from}–${to} of ${count}`,
} as const

export const REFUND_STATUS: Readonly<Record<SquarePosRefundStatus, string>> = {
  pending: "Pending",
  completed: "Completed",
  rejected: "Rejected",
  failed: "Failed",
}

export const DRAWER = {
  heading: (registerId: string) => `Register ${registerId}`,
  open: "Open",
  closed: "Closed",
  openedAt: (time: string, by: string) => `Opened ${time} by ${by}`,
  closedAt: (time: string, by: string) => `Closed ${time} by ${by}`,
  float: "Opening float",
  cashSales: "Cash sales",
  paidIn: "Paid in",
  paidOut: "Paid out",
  cashRefunds: "Cash refunds",
  expected: "Expected in drawer",
  counted: "Counted",
  variance: "Variance",
  openHeading: "Open the register",
  floatLabel: "Cash in the drawer now",
  openButton: "Open register",
  opening: "Opening…",
  moveHeading: "Paid in or paid out",
  moveLegend: "Direction",
  amountLabel: "Amount",
  reasonLabel: "Reason",
  record: "Record",
  recording: "Recording…",
  recorded: "Recorded.",
  closeHeading: "Close the register",
  countedLabel: "Cash counted",
  countedHint: "Count every note and coin in the drawer. The server works out the variance.",
  noteLabel: "Note",
  closeButton: "Close register",
  closing: "Closing…",
  noCurrency: "Load the catalog first so the register knows the currency.",
  noOpenClose: "Your POS role cannot open or close the register.",
  noMovement: "Your POS role cannot record paid in or paid out.",
  historyHeading: "Session history",
  historyCaption: "Register sessions at this location, newest first",
  opened: "Opened",
  closedColumn: "Closed",
  statusColumn: "Status",
  movementsHeading: (opened: string) => `Cash movements, session opened ${opened}`,
  showMovements: "Movements",
  showMovementsName: (opened: string) => `Show cash movements for the session opened ${opened}`,
  movementsEmpty: "No cash moved in this session.",
  historyEmptyTitle: "No sessions yet",
  historyEmptyBody: "Open the register to start the first one.",
  shiftsHeading: "Square drawer shifts",
  shiftsBody: "Drawers opened on Square's own POS app. Read only; they are separate from the registers above.",
  shiftsCaption: "Square drawer shifts at this location",
  shiftsEmpty: "Square has no drawer shifts for this location.",
  state: "State",
  description: "Description",
  stillOpen: "Still open",
} as const

export const MOVEMENT: Readonly<Record<SquarePosCashMovement["type"], string>> = {
  paid_in: "Paid in",
  paid_out: "Paid out",
  cash_sale: "Cash sale",
  change_given: "Change given",
  cash_refund: "Cash refund",
}

export const DEVICES = {
  heading: "Square Terminals",
  intro: "Terminals paired with this location in Square. Pair a new one in Square's dashboard with a device code.",
  caption: "Square Terminals at this location",
  name: "Name",
  type: "Type",
  status: "Status",
  id: "Device id",
  reload: "Reload",
  unnamed: "Unnamed device",
} as const

export const STAFF = {
  heading: "Staff",
  intro: "Who can sell, refund and run the drawer at this location.",
  caption: "Staff with a POS role at this location",
  person: "Person",
  role: "Role",
  updated: "Changed",
  actions: "Actions",
  roleSelect: (name: string) => `Role for ${name}`,
  save: "Save role",
  saveName: (name: string) => `Save role for ${name}`,
  remove: "Remove POS access",
  removeName: (name: string) => `Remove POS access for ${name}`,
  confirm: (name: string) => `Remove ${name}'s POS access? They can no longer sell or see sales here.`,
  confirmYes: "Remove access",
  confirmNo: "Keep access",
  saved: (name: string) => `Saved ${name}'s role.`,
  removed: (name: string) => `Removed ${name}'s POS access.`,
  noPermission: "Only a POS manager can change roles.",
  emptyTitle: "No one has a POS role here yet",
  emptyBody: "Give staff a role from this list once they have a Medusa admin account.",
} as const

/** Why a capability is off, in the same words the tender panel uses. */
export function capabilityReason(item: SquareCapability | null): string {
  if (!item) return tenderReason("capability_off")
  if (item.reason === "not_connected") return tenderReason("not_connected")
  if (item.reason === "no_device") return tenderReason("no_device")
  if (item.missing_scopes.length > 0 || item.reason === "missing_scopes") return tenderReason("missing_scopes", item.missing_scopes)
  return tenderReason("capability_off")
}

export const TIME = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })
export const formatTime = (iso: string | null): string => (iso ? TIME.format(new Date(iso)) : "")
