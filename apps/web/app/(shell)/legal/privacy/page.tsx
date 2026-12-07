import { Link } from '@acme/ui/html';
import { Policy, PolicySection, policyLink } from '../Policy';

export const metadata = { title: 'Privacy policy' };

export default function PrivacyPage() {
  return <Policy title="Privacy policy" intro="This notice explains how Atelier uses information when you browse, shop, plan a room, contact the team or use Studio+.">
    <PolicySection title="Shopping and account information">We use your sign-in information to authenticate you. Demo checkout uses a sample address and a simulated card choice. Your device keeps the demo bag and receipt. Atelier stores the order reference, product choices and time to show delivery progress.</PolicySection>
    <PolicySection title="Room projects and conversations">When you save a project, we store the room details and furniture choices needed to open it again. Messages, attachments and appointments you submit are used to provide the help you request. Camera-based previews need device permission. You can revoke it in your browser or device settings. Media you deliberately share during a consultation is available to the service and participants involved in that session.</PolicySection>
    <PolicySection title="Membership and delivery texts">Atelier records your demo membership and its end date on your account. If you opt in to order texts, we use Twilio to verify your number and send real updates about simulated delivery. Verification attempts are limited. We clear the phone number from the demo notification queue after 24 hours when the cleanup job runs. Reply STOP to opt out.</PolicySection>
    <PolicySection title="Cookies and optional analytics">Session cookies and local storage keep you signed in and maintain preferences and shopping state. If you enable optional usage analytics, we collect interactions, device and app details, and approximate location derived from your connection. Web session recordings may be enabled with that choice. Typed inputs are masked and sensitive screens are excluded. Change your choice in <Link href="/account/privacy" className={policyLink}>Analytics and privacy</Link>.</PolicySection>
    <PolicySection title="Who receives information">Hosting, storage, payment, delivery, communications, analytics and error-reporting providers receive information needed for the features they operate. Authorized Atelier staff use it for service and support. We may disclose information when required by law or to protect accounts and the service.</PolicySection>
    <PolicySection title="Retention and your choices">We keep information for the time needed to operate your account, provide the requested service, resolve disputes and meet tax, accounting or other legal obligations. Depending on where you live, you may have rights to access, correct, receive or delete information. Contact us to make a request. We may ask you to verify your identity. Certain transaction records may need to be retained.</PolicySection>
    <PolicySection title="Updates">We will publish revisions here and communicate material changes when required.</PolicySection>
  </Policy>;
}
