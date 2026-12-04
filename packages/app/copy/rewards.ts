import type { RewardsEntry } from '@acme/auth';
import { formatMembershipDate } from './membership';

/**
 * Account → Rewards: the store's points program and the marketing opt-in.
 * Rewards points are separate from Studio+ (the app subscription) and say so.
 * Voice as in docs/design/COPY.md: plain, specific, sentence case, no urgency.
 */

const points = (n: number) => `${n.toLocaleString()} ${Math.abs(n) === 1 ? 'point' : 'points'}`;

const entryLabels: Record<RewardsEntry['kind'], string> = {
  earn: 'Earned on an order',
  reversal: 'Taken back after a refund',
  redeem: 'Spent',
  release: 'Returned to you',
  expiry: 'Expired',
  adjust: 'Adjusted by our team',
  forfeit: 'Removed when you left rewards',
};

export const rewardsCopy = {
  heading: 'Rewards',
  body: 'Earn points on what you buy in this store. Rewards are separate from Studio+.',
  loading: 'Loading your rewards',
  unavailable: 'We could not load your rewards. Check your connection, then try again.',
  retry: 'Try again',
  joinBody: (perUnit: number, currency: string) => `Join to earn ${points(perUnit)} for every 1 ${currency.toUpperCase()} you spend.`,
  join: 'Join rewards',
  rejoinBody: 'You left rewards. Join again to start earning; your points start from zero.',
  balanceLabel: 'Your points',
  balance: points,
  tier: (tier: string) => `Tier: ${tier}`,
  nextTier: (needed: number, tier: string) => `${points(needed)} more to reach ${tier}`,
  expiring: (n: number, at: string) => `${points(n)} expire on ${formatMembershipDate(Date.parse(at))}`,
  historyHeading: 'Recent activity',
  historyEmpty: 'No points yet. Your next order earns some.',
  entry: (e: RewardsEntry) => `${entryLabels[e.kind]}: ${e.points > 0 ? '+' : ''}${e.points.toLocaleString()}`,
  entryDate: (at: string) => formatMembershipDate(Date.parse(at)),
  leave: 'Leave rewards',
  leaveConfirm: (balance: number) => (balance > 0 ? `Leave rewards and lose ${points(balance)}? This can't be undone.` : 'Leave rewards? You stop earning points.'),
  leaveConfirmAction: 'Leave and lose points',
  leaveKeep: 'Stay in rewards',
  marketing: 'Send me offers and reminders',
  marketingNote: 'Occasional offers and reminders about items left in your bag. Order updates are separate and not affected.',
  saveFailed: 'That change was not saved. Try again.',
} as const;
