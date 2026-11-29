import { allowFields, defineMiddlewares } from "@medusajs/framework/http"

import { systemPaymentGuard } from "./system-payment-guard"

export default defineMiddlewares({
  routes: [
    // Lets storefronts ask for the Payload content with `fields=*payload_product`
    // (Medusa's Payload guide, step 9a; `allowFields` is in
    // @medusajs/framework dist/http/middlewares/allow-fields-middleware.d.ts).
    // No `method`: a method-scoped middleware runs after `fields` is validated.
    { matcher: "/store/products", middlewares: [allowFields("payload_product")] },
    { matcher: "/store/products/:id", middlewares: [allowFields("payload_product")] },
    {
      matcher: "/store/payment-collections/:id/payment-sessions",
      method: ["POST"],
      middlewares: [systemPaymentGuard()],
    },
  ],
})
