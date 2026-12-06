import { Link } from '@acme/ui/html';
import { Policy, PolicySection, policyLink } from '../Policy';

export const metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return <Policy title="Terms of use" intro="These terms cover your use of Atelier’s storefront and room-planning tools, including the optional Studio+ membership.">
    <PolicySection title="Your account and projects">Use an account you control and keep your sign-in details private. You retain the rights to the room plans, photos and other material you contribute. You give Atelier permission to store and display that material to provide the features you choose. Share only material you have permission to use.</PolicySection>
    <PolicySection title="The annual membership">Studio+ is an annual subscription tied to your Atelier account. Checkout shows your local price, currency, billing period and any applicable taxes before you confirm. By completing a paid subscription, you authorize the payment provider to charge that price and collect renewal payments each year until you cancel. Shopping for furniture is separate from membership.</PolicySection>
    <PolicySection title="Cancel or manage a subscription">For a web purchase, open <Link href="/account/membership" className={policyLink}>Membership</Link> and choose Manage billing, or use the customer portal link in your receipt. For an Apple or Google purchase, open Subscriptions in the store account you used. Cancel before the next charge. A cancellation normally leaves access available through the paid period. Deleting the app does not cancel a store subscription.</PolicySection>
    <PolicySection title="Gifts and refunds">A complimentary membership gives access for its stated term. It ends without a charge or automatic renewal. To request a refund for a paid purchase, contact the store that billed you or contact Atelier for a web purchase. Applicable consumer rights continue to apply.</PolicySection>
    <PolicySection title="Using the room planner">Room dimensions, finishes, lighting simulations and AR placement are visual estimates. Check measurements, doorways and the product description before ordering furniture. Keep the physical area clear when using a camera or headset.</PolicySection>
    <PolicySection title="Orders and acceptable use">Your furniture order is subject to the price, delivery details and return information shown for that order. Use the service lawfully and respect other people’s accounts, designs and privacy. Atelier may restrict access for misuse. We will communicate material changes that affect an existing subscription.</PolicySection>
    <PolicySection title="Your information">The <Link href="/legal/privacy" className={policyLink}>privacy policy</Link> explains how account, project and subscription information is used.</PolicySection>
  </Policy>;
}
