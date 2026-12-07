import { Link } from '@acme/ui/html';
import { Policy, PolicySection, policyLink } from '../Policy';

export const metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return <Policy title="Terms of use" intro="These terms cover your use of Atelier’s storefront and room-planning tools, including the optional Studio+ membership.">
    <PolicySection title="Your account and projects">Use an account you control and keep your sign-in details private. You retain the rights to the room plans, photos and other material you contribute. You give Atelier permission to store and display that material to provide the features you choose. Share only material you have permission to use.</PolicySection>
    <PolicySection title="Demo orders and Studio+">Atelier is a demonstration showroom. Choose a provided test card to simulate an approved or declined purchase. Product prices and the annual Studio+ price illustrate checkout. Orders do not ship. Studio+ demo access and gifts end on the date shown in <Link href="/account/membership" className={policyLink}>Membership</Link>, without payment or renewal.</PolicySection>
    <PolicySection title="Delivery texts">Texts are optional and never required to place a demo order. If you request a verification code and confirm your number, Atelier sends up to three transactional updates for that demo order. Delivery is simulated, and nothing ships. Message and data rates may apply. Reply HELP for help or STOP to opt out. You can also <Link href="#policy-contact" className={policyLink}>contact Atelier</Link> for support.</PolicySection>
    <PolicySection title="Using the room planner">Room dimensions, finishes, lighting simulations and AR placement are visual estimates. Check measurements, doorways and the product description before ordering furniture. Keep the physical area clear when using a camera or headset.</PolicySection>
    <PolicySection title="Orders and acceptable use">Use the service lawfully and respect other people’s accounts, designs and privacy. Atelier may restrict access for misuse. We will communicate material changes that affect an existing subscription.</PolicySection>
    <PolicySection title="Your information">The <Link href="/legal/privacy" className={policyLink}>privacy policy</Link> explains how account, project and subscription information is used.</PolicySection>
  </Policy>;
}
