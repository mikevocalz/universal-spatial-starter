import type { catalogCopy } from './catalog';
import type { showroomCopy } from './showroom';
import type { homeRuntimeCopy } from '../storefront/copy/home-runtime';
import type { contentCopy } from '../content/copy';

type CopyShape<T> = T extends (...args: infer A) => string ? (...args: A) => string :
  T extends string ? string : { readonly [K in keyof T]: CopyShape<T[K]> };

export type CatalogInterface = CopyShape<typeof catalogCopy>;
export type HomeInterface = CopyShape<typeof homeRuntimeCopy>;
export type ShowroomInterface = CopyShape<typeof showroomCopy>;
export type LoadFailedInterface = CopyShape<Pick<typeof contentCopy, 'loadFailedHeading' | 'loadFailedBody' | 'retry'>>;
