import { motifImage } from '@acme/assets/motif';
import { EmptyState } from '@acme/ui/EmptyState';
import type { LazyEmptyStateProps } from '../../content/lazy-empty-state';

export function CommerceEmptyState({ motif, ...props }: LazyEmptyStateProps) {
  return <EmptyState {...props} art={motif ? motifImage(motif) : undefined} />;
}
