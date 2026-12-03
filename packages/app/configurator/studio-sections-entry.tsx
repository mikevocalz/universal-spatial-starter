'use client';

import type { ComponentProps } from 'react';
import { MembershipProvider } from '../providers/membership';
import { StudioSections as Controls } from './StudioSections';

/** Web: the configurator's only membership consumers live in this already lazy chunk. */
export function StudioSections(props: ComponentProps<typeof Controls>) {
  return <MembershipProvider><Controls {...props} /></MembershipProvider>;
}
