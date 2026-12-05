import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

import { quoteGrocerySubstitution, readGroceryLineId, requireGrocerySubstitutions, type GrocerySelectionInput } from "../../../../../grocery-substitutions"
import { restaurant } from "../../../../../restaurant"
import { writableRestaurantCart } from "../../restaurant-cart-access"

type Body = GrocerySelectionInput & { expected_version?: unknown; request_id?: unknown }
type Consent = {
  id: string
  line_id: string
  original_variant_id: string
  substitute_variant_id: string | null
  location_id: string
  currency_code: string
  quantity: number
  max_unit_minor: number
  version: number
  last_request_id: string
}

const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)
const notFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Substitution preference not found.")
const stale = () => new MedusaError(MedusaError.Types.CONFLICT, "The substitution preference changed. Reload and try again.")
const view = (row: Consent | undefined) => row ? {
  line_id: row.line_id,
  original_variant_id: row.original_variant_id,
  substitute_variant_id: row.substitute_variant_id,
  location_id: row.location_id,
  currency_code: row.currency_code,
  quantity: row.quantity,
  max_unit_minor: row.max_unit_minor,
  version: row.version,
} : null

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  requireGrocerySubstitutions()
  const cart = await writableRestaurantCart(req, req.params.id)
  const line_id = readGroceryLineId(req.query.line_id)
  const [row] = await restaurant(req.scope).listGrocerySubstitutionConsents({ cart_id: cart.id, line_id })
  res.set("Cache-Control", "private, no-store")
  res.json({ consent: view(row) })
}

export async function POST(req: MedusaRequest<Body>, res: MedusaResponse) {
  requireGrocerySubstitutions()
  // Check access before acquiring the cart lock, then recheck inside it to
  // avoid writing a preference after the cart completed or changed owner.
  const authorizedCart = await writableRestaurantCart(req, req.params.id)
  const body = req.body ?? {}
  const line_id = readGroceryLineId(body.line_id)
  const version = body.expected_version
  const requestId = body.request_id
  if (typeof version !== "number" || !Number.isInteger(version) || version < 0 || version > 2_147_483_646) {
    throw invalid("expected_version must be a nonnegative whole number.")
  }
  if (typeof requestId !== "string" || !/^[A-Za-z0-9_-]{12,80}$/.test(requestId)) throw invalid("A request_id is required.")
  if (body.allow_substitution !== true && body.allow_substitution !== false) throw invalid("Explicitly allow or decline substitution.")
  if (body.allow_substitution === false && body.substitute_variant_id !== undefined) throw invalid("Remove the substitute variant when revoking.")
  const selected = body.allow_substitution === true ? body.substitute_variant_id : null

  const row = await req.scope.resolve(Modules.LOCKING).execute(authorizedCart.id, async () => {
    requireGrocerySubstitutions()
    const cart = await writableRestaurantCart(req, authorizedCart.id)
    const service = restaurant(req.scope)
    const [prior] = await service.listGrocerySubstitutionConsents({ cart_id: cart.id, line_id })
    if (prior?.last_request_id === requestId) {
      if (prior.version !== version + 1 || prior.substitute_variant_id !== selected) throw stale()
      return prior
    }
    if ((prior?.version ?? 0) !== version) throw stale()

    if (body.allow_substitution === false) {
      if (!prior) throw notFound()
      return service.updateGrocerySubstitutionConsents({
        id: prior.id, substitute_variant_id: null, version: version + 1, last_request_id: requestId,
      })
    }

    // Reprice the explicit selection; never persist quantities, prices, or a
    // ceiling from the request. The fixed snapshot is never updated.
    const quote = await quoteGrocerySubstitution(req, cart, body)
    if (quote.max_unit_minor > 2_147_483_647 || quote.quantity > 2_147_483_647) throw invalid("The original line is out of range.")
    if (prior) {
      if (prior.original_variant_id !== quote.original_variant_id || prior.location_id !== quote.location_id ||
        prior.currency_code !== quote.currency_code || prior.quantity !== quote.quantity ||
        prior.max_unit_minor !== quote.max_unit_minor || quote.substitute_unit_minor > prior.max_unit_minor) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "The original line changed. Remove it and add it again before allowing a substitute.")
      }
      return service.updateGrocerySubstitutionConsents({
        id: prior.id, substitute_variant_id: quote.substitute_variant_id,
        version: version + 1, last_request_id: requestId,
      })
    }
    return service.createGrocerySubstitutionConsents({
      cart_id: cart.id, line_id, original_variant_id: quote.original_variant_id,
      substitute_variant_id: quote.substitute_variant_id, location_id: quote.location_id,
      currency_code: quote.currency_code, quantity: quote.quantity, max_unit_minor: quote.max_unit_minor,
      version: version + 1, last_request_id: requestId,
    })
  }, { timeout: 10 })

  res.set("Cache-Control", "private, no-store")
  res.json({ consent: view(row) })
}
