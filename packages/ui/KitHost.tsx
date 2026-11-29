'use client';
import { Host } from '@expo/ui';
import type { ComponentProps } from 'react';

export type KitHostProps = ComponentProps<typeof Host>;

/**
 * The `@expo/ui` Host every kit control on native renders inside. This file
 * is the fallback for targets without their own fork (Android, PICO, Quest):
 * the Host as `@expo/ui` ships it. `KitHost.ios.tsx` adds the ATELIER tint
 * and colour scheme; an Android fork can add `colorOverrides` the same way.
 */
export function KitHost(props: KitHostProps) {
  return <Host {...props} />;
}
