import { allowFields, authenticate, defineMiddlewares } from "@medusajs/framework/http"

import { refuseBusinessGroupChange } from "./b2b-guards"
import {
  closeGenericProviderRoute,
  protectIdentityMetadata,
  refuseCustomerSignUp,
  refuseCustomerTokenRenewal,
} from "./identity-guards"
import { requireRestaurant } from "./restaurant-guard"
import { requireOrderOwner } from "./return-guard"
import { refuseProcessMemorySessions } from "./session-guard"
import { refuseAdminSquarePosRefund, refuseStoreSquarePosSession } from "./square-pos-guard"
import { systemPaymentGuard } from "./system-payment-guard"

// Matchers use the path syntax of Medusa's own route middlewares
// (@medusajs/medusa dist/api/store/customers/middlewares.js, "/store/customers/me{*splat}").
export default defineMiddlewares({
  routes: [
    // Restaurant ordering and the kitchen display (#130): 404 unless the
    // deployment is a restaurant (src/api/restaurant-guard.ts).
    { matcher: "/store/restaurant{*splat}", middlewares: [requireRestaurant()] },
    { matcher: "/store/carts/:id/menu-items", method: ["POST"], middlewares: [requireRestaurant(), authenticate("customer", ["bearer"], { allowUnauthenticated: true })] },
    { matcher: "/store/carts/:id/restaurant", method: ["POST"], middlewares: [requireRestaurant(), authenticate("customer", ["bearer"], { allowUnauthenticated: true })] },
    { matcher: "/store/carts/:id/grocery-substitution-preview", method: ["POST"], middlewares: [requireRestaurant(), authenticate("customer", ["bearer"], { allowUnauthenticated: true })] },
    { matcher: "/store/carts/:id/grocery-substitution-consent", method: ["GET", "POST"], middlewares: [requireRestaurant(), authenticate("customer", ["bearer"], { allowUnauthenticated: true })] },
    {
      // Kitchen status of a placed order: the completed cart is the guest's
      // capability, as for checkout-status; an account order needs its owner's token.
      matcher: "/store/carts/:id/kitchen-status",
      method: ["GET"],
      middlewares: [requireRestaurant(), authenticate("customer", ["bearer"], { allowUnauthenticated: true })],
    },
    { matcher: "/admin/kitchen{*splat}", middlewares: [requireRestaurant()] },
    { matcher: "/admin/restaurant{*splat}", middlewares: [requireRestaurant()] },
    // Lets storefronts ask for the Payload content with `fields=*payload_product`
    // (Medusa's Payload guide, step 9a; `allowFields` is in
    // @medusajs/framework dist/http/middlewares/allow-fields-middleware.d.ts).
    // No `method`: a method-scoped middleware runs after `fields` is validated.
    { matcher: "/store/products", middlewares: [allowFields("payload_product")] },
    { matcher: "/store/products/:id", middlewares: [allowFields("payload_product")] },
    {
      matcher: "/store/payment-collections/:id/payment-sessions",
      method: ["POST"],
      middlewares: [systemPaymentGuard(), refuseStoreSquarePosSession()],
    },
    { matcher: "/admin/payments/:id/refund", method: ["POST"], middlewares: [refuseAdminSquarePosRefund()] },
    // One identity (prompt 3 M2). See src/api/identity-guards.ts.
    { matcher: "/auth/:actor_type/better-auth{*splat}", middlewares: [closeGenericProviderRoute()] },
    { matcher: "/auth/:actor_type/:auth_provider{/*splat}", middlewares: [closeGenericProviderRoute()] },
    { matcher: "/auth/session", method: ["POST"], middlewares: [refuseCustomerTokenRenewal()] },
    // No cookie sessions outside local development (ADR 0013; src/api/session-guard.ts).
    { matcher: "/auth/session", method: ["POST"], middlewares: [refuseProcessMemorySessions()] },
    { matcher: "/auth/token/refresh", method: ["POST"], middlewares: [refuseCustomerTokenRenewal()] },
    { matcher: "/store/customers", method: ["POST"], middlewares: [refuseCustomerSignUp()] },
    { matcher: "/store/customers/me", method: ["POST"], middlewares: [protectIdentityMetadata()] },
    {
      matcher: "/store/identity/me",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      matcher: "/store/identity/business",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    // B2B (PR #132): the signed-in buyer's own account and quotes; business
    // groups change only through /admin/b2b/accounts (src/api/b2b-guards.ts).
    { matcher: "/store/b2b{*splat}", middlewares: [authenticate("customer", ["bearer"])] },
    { matcher: "/admin/customer-groups/:id/customers", method: ["POST"], middlewares: [refuseBusinessGroupChange("param")] },
    { matcher: "/admin/customer-groups/:id", method: ["DELETE"], middlewares: [refuseBusinessGroupChange("param")] },
    { matcher: "/admin/customers/:id/customer-groups", method: ["POST"], middlewares: [refuseBusinessGroupChange("body")] },
    // Marketplace vendors (PR #132): a vendor token (actor_type "vendor") reaches
    // only /vendors, and every route there scopes to its own vendor.
    { matcher: "/vendors{*splat}", middlewares: [authenticate("vendor", ["bearer"])] },
    // A vendor person's emailpass registration token redeems their staff invite
    // here; it reaches nothing else (src/marketplace/vendor-invites.ts).
    {
      matcher: "/vendor-invites/accept",
      method: ["POST"],
      middlewares: [authenticate("vendor", ["bearer"], { allowUnregistered: true })],
    },
    // M5: an order is read, and a return requested, only by the customer who placed it.
    {
      matcher: "/store/orders/:id",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"]), requireOrderOwner("params")],
    },
    {
      matcher: "/store/returns",
      method: ["POST"],
      middlewares: [authenticate("customer", ["bearer"]), requireOrderOwner()],
    },
    {
      matcher: "/store/identity/orders/:id/status",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      matcher: "/store/identity/orders/:id/pickup",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      matcher: "/store/identity/orders/:id/pickup/arrived",
      method: ["POST"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      // Gift card codes need no account; the customer's own store credit needs their token.
      matcher: "/store/carts/:id/store-credit{*splat}",
      middlewares: [authenticate("customer", ["bearer"], { allowUnauthenticated: true })],
    },
    {
      matcher: "/store/identity/store-credit",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      // Downloads and gift cards bought as products (src/digital.ts): the buyer's own only.
      matcher: "/store/identity/digital{*splat}",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      // "Add this room to bag" (src/api/store/carts/[id]/room-lines): a guest
      // calls it with no token; a signed-in customer's token proves their cart.
      matcher: "/store/carts/:id/room-lines",
      method: ["POST"],
      middlewares: [authenticate("customer", ["bearer"], { allowUnauthenticated: true })],
    },
    {
      // A checkout receipt uses the cart capability for guests, but account
      // carts still require their owner's bearer token in the handler.
      matcher: "/store/carts/:id/checkout-status",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"], { allowUnauthenticated: true })],
    },
    // Loyalty and marketing consent (src/api/store/identity/loyalty, marketing-consent): the signed-in customer's own account only.
    {
      matcher: "/store/identity/loyalty{*splat}",
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      matcher: "/store/identity/marketing-consent",
        middlewares: [authenticate("customer", ["bearer"])],
      },
    { matcher: "/hooks/notifications/resend", method: ["POST"], bodyParser: { preserveRawBody: true, sizeLimit: "128kb" } },
    // The Square sync webhook's signature covers the exact bytes (src/api/hooks/square-sync).
    { matcher: "/hooks/square-sync", method: ["POST"], bodyParser: { preserveRawBody: true, sizeLimit: "1mb" } },
    {
      // Transactional notification choices and SMS consent
      // (src/api/store/identity/notification-preferences/route.ts).
      matcher: "/store/identity/notification-preferences",
      method: ["GET", "POST"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    // Local delivery tracking is read only by the customer who placed the order.
    {
      matcher: "/store/orders/:id/delivery-tracking",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"]), requireOrderOwner("params")],
    },
    {
      matcher: "/store/identity/cart",
      method: ["GET", "POST"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
  ],
})
