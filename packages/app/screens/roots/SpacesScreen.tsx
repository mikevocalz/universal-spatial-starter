'use client';
import { spacesCopy } from '../../copy/spaces';
import { RootEmptyState } from './RootEmptyState';

export function SpacesScreen() {
  return <RootEmptyState id="spaces" copy={spacesCopy} exit="shop" />;
}
