# Atelier checkout SMS consent

**Prelaunch opt-in evidence for Atelier’s simulated showroom orders.** The screenshots below render Atelier’s checkout consent component with simplified visual styling and a local test fixture. No customer data, live order, real phone number, provider credential or outbound SMS is used in these captures.

- **Entry point:** [Atelier storefront checkout](https://atelier-black-gamma.vercel.app/checkout), in the Payment step of a demo order. The text option appears only after a verified sender is enabled. It starts off and is not needed to complete checkout.
- **Affirmative consent:** The shopper chooses “Text me real updates for this demo order.” This reveals the program details and an empty US mobile number field. The shopper enters their number and chooses “Send verification code” to request one text. Entry of the code confirms that they control the number. Completing a demo order after verification enables up to three updates for that order only. There is no marketing or automatic enrollment from an account phone number.
- **Disclosures at opt-in:** One verification code plus up to three status updates per demo order. Message and data rates may apply. Reply HELP for help or STOP to opt out. [Privacy policy](https://atelier-black-gamma.vercel.app/legal/privacy), [SMS terms](https://atelier-black-gamma.vercel.app/legal/terms) and [Atelier support](https://atelier-black-gamma.vercel.app/legal/terms#policy-contact) are linked beside the phone field.
- **Example delivery update:** “Atelier demo order DEMO-1042: On its way. Delivery is simulated. Reply STOP to opt out.” No items ship.

## Before the shopper opts in

![The optional SMS switch is off in the payment step.](01-optional.png)

## After the shopper opens SMS opt-in

![The checkout shows the message count, rate disclosure, HELP and STOP, policy links, blank phone field and a disabled request button.](02-disclosure.png)

[Checkout consent component in this revision](../../../packages/app/screens/commerce/DemoTracking.tsx)
