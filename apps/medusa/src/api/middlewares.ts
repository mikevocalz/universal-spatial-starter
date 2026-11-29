import { defineMiddlewares } from "@medusajs/framework/http"

import { systemPaymentGuard } from "./system-payment-guard"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/payment-collections/:id/payment-sessions",
      method: ["POST"],
      middlewares: [systemPaymentGuard()],
    },
  ],
})
