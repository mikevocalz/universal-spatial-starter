import { EveningBag, EveningHome, EveningProduct } from '@acme/app/screens/labs/directions/Evening';
import { IndexBag, IndexHome, IndexProduct } from '@acme/app/screens/labs/directions/MaterialIndex';
import { PlinthBag, PlinthHome, PlinthProduct } from '@acme/app/screens/labs/directions/Plinth';
import { directions, type DirectionId } from '@acme/theme';
import { archivo, bodoniModa, hankenGrotesk, jost } from '../fonts';

export const DIRECTION_IDS = Object.keys(directions) as DirectionId[];
export const isDirection = (value: string): value is DirectionId => (DIRECTION_IDS as string[]).includes(value);
export const basePath = (id: DirectionId) => `/labs/directions/${id}`;

export const SCREENS = {
  plinth: { Home: PlinthHome, Product: PlinthProduct, Bag: PlinthBag, fonts: `${bodoniModa.variable} ${jost.variable}` },
  evening: { Home: EveningHome, Product: EveningProduct, Bag: EveningBag, fonts: hankenGrotesk.variable },
  index: { Home: IndexHome, Product: IndexProduct, Bag: IndexBag, fonts: archivo.variable },
} as const satisfies Record<DirectionId, unknown>;
