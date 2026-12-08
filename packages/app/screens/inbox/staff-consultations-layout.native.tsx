import type { StaffConsultationsLayoutProps } from './staff-consultations-layout';
import { InboxPage } from './parts';

export function StaffConsultationsLayout({ title, upcoming, offer }: StaffConsultationsLayoutProps) {
  return <InboxPage title={title}>{upcoming}{offer}</InboxPage>;
}
