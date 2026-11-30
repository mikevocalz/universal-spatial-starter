'use client';

import type { ReactNode } from 'react';
import { compileMotion } from 'kinetrell';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { membershipConfirmed } from './motion';

const compiled = compileMotion(membershipConfirmed);

export function ConfirmationReveal({ children }: { children: ReactNode }) {
  return <GsapMotionProvider motion={compiled} reducedMotion="system">{children}</GsapMotionProvider>;
}

export function ConfirmationTarget({ target, children }: { target: 'mark' | 'heading' | 'next'; children: ReactNode }) {
  return <Motion.div target={target}>{children}</Motion.div>;
}
