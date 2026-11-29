'use client';
import { searchCopy } from '../../copy/search';
import { RootEmptyState } from './RootEmptyState';

export function SearchScreen() {
  return <RootEmptyState id="search" copy={searchCopy} exit="shop" />;
}
