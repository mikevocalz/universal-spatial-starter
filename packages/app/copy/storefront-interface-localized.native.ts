import { showroomCopy } from './showroom';
import { catalogInterface, homeInterface, loadFailedInterface } from './storefront-interface';
import type { WebLanguage } from './web-language';

export const catalogCopyFor = (_language: WebLanguage) => catalogInterface;
export const homeCopyFor = (_language: WebLanguage) => homeInterface;
export const showroomCopyFor = (_language: WebLanguage) => showroomCopy;
export const loadFailedCopyFor = (_language: WebLanguage) => loadFailedInterface;
