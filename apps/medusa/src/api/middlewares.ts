import { authenticate, defineMiddlewares } from "@medusajs/framework/http"

import {
  closeGenericProviderRoute,
  protectIdentityMetadata,
  refuseCustomerSignUp,
  refuseCustomerTokenRenewal,
} from "./identity-guards"
import { systemPaymentGuard } from "./system-payment-guard"

// Matchers use the path syntax of Medusa's own route middlewares
// (@medusajs/medusa dist/api/store/customers/middlewares.js, "/store/customers/me{*splat}").
export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/payment-collections/:id/payment-sessions",
      method: ["POST"],
      middlewares: [systemPaymentGuard()],
    },
    // One identity (prompt 3 M2). See src/api/identity-guards.ts.
    { matcher: "/auth/:actor_type/better-auth{*splat}", middlewares: [closeGenericProviderRoute()] },
    { matcher: "/auth/session", method: ["POST"], middlewares: [refuseCustomerTokenRenewal()] },
    { matcher: "/auth/token/refresh", method: ["POST"], middlewares: [refuseCustomerTokenRenewal()] },
    { matcher: "/store/customers", method: ["POST"], middlewares: [refuseCustomerSignUp()] },
    { matcher: "/store/customers/me", method: ["POST"], middlewares: [protectIdentityMetadata()] },
    {
      matcher: "/store/identity/me",
      method: ["GET"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      matcher: "/store/identity/cart",
      method: ["GET", "POST"],
      middlewares: [authenticate("customer", ["bearer"])],
    },
  ],
})
