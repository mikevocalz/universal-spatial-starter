'use client';

import { ChevronRight } from '@acme/ui/icons';
import { Text, View } from '@acme/ui/tw';
import { Link } from 'solito/link';

export function AccountRow({ href, label, note }: { href: string; label: string; note: string }) {
  return (
    <Link href={href}>
      <View className="min-h-16 flex-row items-center gap-4 border-t border-border py-4 hover:bg-surface-sunken in-focus-visible:outline-2 in-focus-visible:-outline-offset-2 in-focus-visible:outline-focus">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-display text-lg font-semibold text-text">{label}</Text>
          <Text className="font-sans text-sm text-text-muted">{note}</Text>
        </View>
        <ChevronRight size={18} aria-hidden className="text-text-muted" />
      </View>
    </Link>
  );
}
