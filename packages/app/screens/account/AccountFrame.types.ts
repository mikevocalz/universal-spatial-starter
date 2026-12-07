import type { ReactNode } from 'react';

export type AccountFrameProps = {
  signedIn: boolean;
  links: ReactNode;
  settings: ReactNode;
  children: ReactNode;
};
