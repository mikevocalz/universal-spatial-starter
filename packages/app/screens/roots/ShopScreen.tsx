'use client';
import { shopCopy } from '../../copy/shop-home';
import { RootEmptyState } from './RootEmptyState';

export function ShopScreen() {
  return <RootEmptyState id="shop" copy={shopCopy} exit="showroom" />;
}
