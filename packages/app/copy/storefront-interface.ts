import { catalogCopy } from './catalog.ts';
import { showroomCopy } from './showroom.ts';
import { homeRuntimeCopy } from '../storefront/copy/home-runtime.ts';
import { contentCopy } from '../content/copy.ts';

type CopyShape<T> = T extends (...args: infer A) => string ? (...args: A) => string :
  T extends string ? string : { readonly [K in keyof T]: CopyShape<T[K]> };

export { catalogCopy as catalogInterface, homeRuntimeCopy as homeInterface, contentCopy as loadFailedInterface };

export type CatalogInterface = CopyShape<typeof catalogCopy>;
export type HomeInterface = CopyShape<typeof homeRuntimeCopy>;
export type ShowroomInterface = CopyShape<typeof showroomCopy>;
export type LoadFailedInterface = CopyShape<Pick<typeof contentCopy, 'loadFailedHeading' | 'loadFailedBody' | 'retry'>>;
