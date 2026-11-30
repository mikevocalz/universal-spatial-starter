import type { ReactNode } from 'react';

/**
 * Native shows the confirmation at its end state, as the web does under
 * reduced motion. The reveal is web-only (ConfirmationReveal.web.tsx): on
 * native it cost bundle bytes the iOS budget does not have (ADR 0014).
 */
export function ConfirmationReveal({ children }: { children: ReactNode }) {
  return children;
}

export function ConfirmationTarget({ children }: { target: 'mark' | 'heading' | 'next'; children: ReactNode }) {
  return children;
}
