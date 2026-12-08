'use client';
import type { ReactNode } from 'react';
import { View } from '@acme/ui/tw';
import { StorefrontSectionPage } from '../StorefrontSectionPage';

export interface StaffConsultationsLayoutProps { title: string; upcoming: ReactNode; offer: ReactNode }

/** The web heading must not wrap inside the form's narrow sidebar. */
export function StaffConsultationsLayout({ title, upcoming, offer }: StaffConsultationsLayoutProps) {
  return (
    <StorefrontSectionPage title={title} wide>
      <View className="min-w-0 gap-6 lg:flex-row lg:items-start lg:gap-8">
        <View className="min-w-0 gap-6 rounded-media border border-border bg-surface-raised p-4 md:p-8 lg:flex-[2]">{upcoming}</View>
        <View className="min-w-0 gap-6 rounded-media border border-border bg-surface-raised p-4 md:p-8 lg:flex-[3]">{offer}</View>
      </View>
    </StorefrontSectionPage>
  );
}
