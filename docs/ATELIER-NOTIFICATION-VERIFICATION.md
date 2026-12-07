# Atelier notification verification

Atelier has two SMS flows. Having a Twilio account does not enable either one on its own.

| Entry point | Sender | Release check |
| --- | --- | --- |
| Storefront test-card checkout | Atelier web server and `/api/demo-orders/dispatch` | With an opted-in test recipient, verify the code and one text each for Processed, On its way, and Delivered. Close checkout after placing the order: the cron, not the page, sends the later texts. Delivery is simulated. |
| Medusa business notifications | Medusa notification outbox | Check the authenticated Admin notification health endpoint for configuration and dispatch. Match a controlled message to its provider status and verify STOP suppresses further texts. Configured does not mean delivered. |

The storefront server needs `TWILIO_ACCOUNT_SID` and either a complete `TWILIO_API_KEY` / `TWILIO_API_SECRET` pair or the legacy `TWILIO_AUTH_TOKEN`. A complete key pair takes precedence. The account still needs an active SMS sender, referenced by `TWILIO_MESSAGING_SERVICE_SID` or `TWILIO_FROM_NUMBER`. Use an Atelier sender configured to honor STOP. Keep `CRON_SECRET` server-side for the five-minute dispatch schedule. The shopper must still opt in and verify their number for each demo order.

The production probe below creates only a signed cart identifier: it does not store an order or send a text.

```sh
curl --silent --show-error --fail --request POST \
  --header 'x-atelier-demo: cart' \
  https://atelier-black-gamma.vercel.app/api/demo-orders | jq '{smsAvailable}'
```

Medusa's sender belongs on the Medusa service, not just the storefront. Its dispatcher also requires the enabled outbox and the HTTPS webhook base URL. See the Medusa environment example and authenticated notification Health view.

The local tests use disposable PostgreSQL and a fake Twilio response to exercise consent, verification, rejection, ambiguous timeout, rate limits and the delivery sequence. [Twilio test credentials](https://www.twilio.com/docs/iam/test-credentials) can validate the Messages API without sending a text, but cannot verify real delivery, a Messaging Service, or status callbacks. Never use a customer number for a test.
