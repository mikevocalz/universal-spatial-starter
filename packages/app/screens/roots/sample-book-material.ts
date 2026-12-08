import { MATERIALS, type MaterialId } from '../../storefront/materials';

export const isMaterialId = (value: string | null | undefined): value is MaterialId => MATERIALS.some(({ id }) => id === value);
