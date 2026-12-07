import type { BetterAuthOptions } from 'better-auth';
import { APIError } from 'better-auth/api';
import { parseProfilePhone, profilePhoneError } from './profile-phone-input.ts';

export const profilePhoneAuthField = {
  type: 'string',
  required: false,
  returned: false,
} satisfies NonNullable<NonNullable<BetterAuthOptions['user']>['additionalFields']>[string];

export const profilePhoneAuthHooks = {
  create: {
    before: async (user) => {
      if (user.profilePhone === undefined) return;
      const phone = parseProfilePhone(user.profilePhone);
      if (phone === undefined) throw new APIError('BAD_REQUEST', { code: 'INVALID_PROFILE_PHONE', message: profilePhoneError });
      return { data: { ...user, profilePhone: phone } };
    },
  },
  // Profile writes go through the owner-only endpoint, not generic auth updates.
  update: {
    before: async (user) => {
      if (Object.hasOwn(user, 'profilePhone')) throw new APIError('BAD_REQUEST', { message: 'Use Profile to change your phone number.' });
    },
  },
} satisfies NonNullable<NonNullable<BetterAuthOptions['databaseHooks']>['user']>;
