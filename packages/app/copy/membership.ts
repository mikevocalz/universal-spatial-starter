import { membershipEntryCopy } from './membership-entry';
/**
 * Copy for You → Membership and the Studio+ plans screen. Voice as in
 * docs/design/COPY.md: plain, specific, unhurried, sentence case. No urgency,
 * no discounts, no exclamation marks. Prices are never written here: every
 * price string comes from the store through the RevenueCat offering.
 */

export type MembershipStoreKind = 'app_store' | 'play_store' | 'web' | 'other';

/** "December 4, 2026" in the reader's locale. */
export function formatMembershipDate(ms: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' }).format(ms);
}

const storeAccount: Record<MembershipStoreKind, string> = {
  app_store: 'your Apple Account',
  play_store: 'your Google Play account',
  web: 'the card you pay with',
  other: 'your payment method',
};

const storeSettings: Record<MembershipStoreKind, string> = {
  app_store: 'Settings on your iPhone or iPad, under your name, then Subscriptions',
  play_store: 'Google Play, under Payments and subscriptions',
  web: 'the billing page linked from Membership on the ATELIER website',
  other: 'the store you subscribed through',
};

export const membershipCopy = {
  ...membershipEntryCopy,

  planTagline: 'Plan every room in Studio+',
  gift: { heading: 'Your Studio+ membership is a gift', body: 'Your design tools are ready. This gift ends automatically and you won’t be charged.', access: 'Access' },
  annualPeriod: 'a year',
  annualOnly: 'Billed once a year. Renews automatically until you cancel.',
  priceLoading: 'Price from your store',
  priceUnavailable: 'The price shows here when the store answers.',

  status: {
    none: { heading: 'You are on the free plan', body: 'Browse, buy and plan one room for free. Studio+ adds the full design studio.' },
    active: { heading: 'Studio+ is active', renews: (date: string) => `Renews on ${date}` },
    grace_period: {
      heading: 'Studio+ is active',
      bannerTitle: 'We could not take your renewal payment',
      body: (date: string) => `Studio+ stays on while your store tries again, until ${date}. Update your payment method to keep it.`,
      action: 'Update payment method',
    },
    billing_issue: {
      heading: 'Studio+ is paused',
      bannerTitle: 'Your renewal payment did not go through',
      body: 'The design tools are off until the payment goes through. Update your payment method and they come back with your rooms as you left them.',
      action: 'Update payment method',
    },
    cancelled_active_until: {
      heading: 'Studio+ ends soon',
      body: (date: string) => `Auto-renew is off. You keep every Studio+ tool until ${date}, then your account moves to the free plan. Your rooms stay saved.`,
      action: 'Turn renewal back on',
    },
    expired: {
      heading: 'Your Studio+ membership has ended',
      body: (date: string | null) =>
        `${date ? `It ended on ${date}. ` : ''}Your rooms are still saved. Rejoin to open them in the full studio again.`,
      action: 'Rejoin Studio+',
    },
  },

  unconfigured: {
    memberBody: 'You can browse the showroom and save one room on the free plan.',
    heading: 'New subscriptions are currently unavailable',
    body: 'You can still browse the showroom and plan one room for free. Already a member? Sign in to see your access.',
  },
  loadError: {
    heading: 'Membership details did not load',
    body: 'Check your connection and try again. Nothing about your membership has changed.',
    action: 'Try again',
  },
  headset: {
    heading: 'Studio+ on this headset',
    body: 'Membership is available from the ATELIER phone app or website. Sign in here with the same account and your Studio+ tools appear.',
    memberBody: 'Your Studio+ membership comes from your ATELIER account. To change it, use the phone app or website.',
  },
  signedOut: {
    heading: 'Sign in to join Studio+',
    body: 'Studio+ belongs to your ATELIER account, so it follows you to every device. Sign in or create an account to join or restore a purchase.',
    action: 'Sign in',
  },
  anonymousMember: 'This membership is held on this device only. Sign in to attach it to your account.',

  details: {
    plan: 'Plan',
    billed: 'Billed through',
    renews: 'Renews',
    ends: 'Ends',
    ended: 'Ended',
    environment: 'Environment',
    environmentSandbox: 'Sandbox (test purchase, no charge)',
    stores: { app_store: 'App Store', play_store: 'Google Play', rc_billing: 'ATELIER website', stripe: 'ATELIER website', promotional: 'Complimentary', test_store: 'Test store', other: 'Other' } as Record<string, string>,
    checking: 'Checking with your account',
    /** The store reports a membership the account has not confirmed yet; Studio+ tools stay closed until it does. */
    verifying: 'Your store shows this membership. We are confirming it with your account before the Studio+ tools open.',
  },

  compare: {
    heading: 'What Studio+ adds',
    freeIntro: 'Always free',
    plusIntro: 'With Studio+',
    commerceNote: 'Buying furniture, delivery and consultations never need a membership.',
  },

  actions: {
    openStudio: 'Open Studio',
    seePlans: 'See Studio+',
    join: (price: string) => `Join Studio+ for ${price} a year`,
    joinNoPrice: 'Join Studio+',
    restore: 'Restore purchases',
    manage: 'Manage subscription',
    manageWeb: 'Manage billing',
    checkAgain: 'Check again',
    backToMembership: 'Back to membership',
    tryAgain: 'Try again',
  },

  purchase: {
    purchasing: 'Opening your store',
    confirming: 'Confirming with your account',
    verifying: {
      heading: 'Payment received',
      body: 'Your store has confirmed the payment and we are adding Studio+ to your account. This usually takes a few seconds.',
    },
    confirmed: { heading: 'Welcome to Studio+', body: 'Every design tool is now open, on every device where you sign in.' },
    pending: {
      heading: 'Your purchase is waiting for approval',
      body: 'The store will finish it, for example after a family organiser approves it. Studio+ turns on when it does.',
    },
    cancelled: 'Purchase cancelled. Nothing was charged.',
    failed: {
      heading: 'The purchase did not go through',
      network: 'The connection dropped before the store answered. Nothing was charged. Try again when you are back online.',
      not_allowed: 'Purchases are turned off for this account or device, for example by Screen Time or parental controls.',
      already_owned: 'This account already has Studio+. Restore purchases to bring it back here.',
      receipt_in_use: 'This store purchase belongs to another ATELIER account. Sign in with that account to use it.',
      payment_pending: 'The store is still processing the payment. Studio+ turns on when it finishes.',
      store_problem: 'The store had a problem completing the purchase. Nothing was charged. Try again in a few minutes.',
      generic: 'Nothing was charged. Try again, or restore purchases if you have bought before.',
    },
  },

  restore: {
    restoring: 'Looking for your purchases',
    restored: 'Studio+ restored.',
    nothingFound: 'No Studio+ purchase found for this store account. If you joined on another device, sign in with the same ATELIER account.',
    failed: 'Restore did not finish. Check your connection and try again.',
    webNote: 'On the website your membership follows your ATELIER account, so there is nothing to restore: sign in instead.',
    signedOutNote: 'Sign in to restore a Studio+ purchase.',
  },

  manage: {
    noManageUrl: (store: MembershipStoreKind) =>
      `We could not open your subscription settings. You can manage Studio+ in ${storeSettings[store]}.`,
  },

  disclosure: (price: string | null, store: MembershipStoreKind) =>
    `${price ? `Studio+ is ${price} a year. ` : 'Studio+ is billed once a year. '}Payment is charged to ${storeAccount[store]} when you confirm. It renews automatically each year until you cancel. Cancel before your next renewal using the instructions from your billing provider. You can cancel any time in ${storeSettings[store]}.`,

  legal: {
    terms: 'Terms of use',
    privacy: 'Privacy policy',
  },

  paywallFeatureLead: (feature: string) => `${feature} is part of Studio+.`,
} as const;

export type MembershipCopy = typeof membershipCopy;
