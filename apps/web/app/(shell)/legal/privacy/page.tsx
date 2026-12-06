import { Link } from '@acme/ui/html';
import { Policy, PolicySection, policyLink } from '../Policy';

export const metadata = { title: 'Privacy policy' };

export default function PrivacyPage() {
  return <Policy title="Privacy policy" intro="This notice explains how Atelier uses information when you browse, shop, plan a room, contact the team or use Studio+.">
    <PolicySection title="Shopping and account information">We use your sign-in information to authenticate you. When you place an order, we use the contact details, delivery address, products, payment status and order history needed for payment, delivery, returns and customer service. Payment details are collected by the payment provider.</PolicySection>
    <PolicySection title="Room projects and conversations">When you save a project, we store the room details and furniture choices needed to open it again. Messages, attachments and appointments you submit are used to provide the help you request. Camera-based previews need device permission. You can revoke it in your browser or device settings. Media you deliberately share during a consultation is available to the service and participants involved in that session.</PolicySection>
    <PolicySection title="Membership and payment providers">RevenueCat and the store or payment provider you use process your subscription. Atelier uses your account identifier, transaction or product references, store, access status and renewal or end date to activate features, resolve billing questions and prevent duplicate grants.</PolicySection>
    <PolicySection title="Cookies and optional analytics">Session cookies and local storage keep you signed in and maintain preferences and shopping state. If you enable optional usage analytics, we collect interactions, device and app details, and approximate location derived from your connection. Web session recordings may be enabled with that choice. Typed inputs are masked and sensitive screens are excluded. Change your choice in <Link href="/account/privacy" className={policyLink}>Analytics and privacy</Link>.</PolicySection>
    <PolicySection title="Who receives information">Hosting, storage, payment, delivery, communications, analytics and error-reporting providers receive information needed for the features they operate. Authorized Atelier staff use it for service and support. We may disclose information when required by law or to protect accounts and the service.</PolicySection>
    <PolicySection title="Retention and your choices">We keep information for the time needed to operate your account, provide the requested service, resolve disputes and meet tax, accounting or other legal obligations. Depending on where you live, you may have rights to access, correct, receive or delete information. Contact us to make a request. We may ask you to verify your identity. Certain transaction records may need to be retained.</PolicySection>
    <PolicySection title="Updates">We will publish revisions here and communicate material changes when required.</PolicySection>
  </Policy>;
}
