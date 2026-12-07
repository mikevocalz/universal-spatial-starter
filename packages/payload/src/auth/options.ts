// Better Auth options for ATELIER. Shared by the collection generator
// (schema) and createAuth (runtime), so both see the same plugins and fields.
//
// Enabled: passkey, Apple, Google, email and password, Resend mail, bearer
// sessions for the native app, account linking rules, the security notices,
// the Vercel background-task handler, the `/payload-api/auth` mount, and the
// `jwt` plugin, so `/payload-api/auth/jwks` and `/payload-api/auth/token`
// exist for services that verify a session offline.
// Not offered: age gates, Amazon, SMS and phone, guardian consent, sign-in
// allowlists, the OAuth provider, username and device authorization.
import { passkey } from '@better-auth/passkey';
import { waitUntil } from '@vercel/functions';
import type { BetterAuthOptions } from 'better-auth';
import { profilePhoneAuthField, profilePhoneAuthHooks } from './profile-phone-auth.ts';
import { bearer } from 'better-auth/plugins/bearer';
import { jwt } from 'better-auth/plugins/jwt';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { DEFAULT_ROLE } from '../access/roles.ts';
import { createAuthMailer } from './email.ts';
import { readAuthEnv } from './env.ts';
import { changeEmailMail, type MailContent, resetPasswordMail, signInMethodAddedMail, signInMethodRemovedMail, verifyEmailMail } from './templates.ts';

/** Payload serves REST at `routes.api`; the plugin mounts Better Auth under it. */
export const PAYLOAD_API_ROUTE = '/payload-api';
/** Better Auth's path under {@link PAYLOAD_API_ROUTE}. */
export const AUTH_BASE_PATH = '/auth';

const env = readAuthEnv(process.env);
/** The Resend sender, or `undefined` when this environment cannot send mail. */
export const sendMail = createAuthMailer(env);
export const authEmailFrom = env.emailFrom;

// Lockout guard: requireEmailVerification with no working
// sender refuses every unverified sign-in forever. Fail the boot instead.
if (env.requireEmailVerification && sendMail === undefined) {
  throw new Error(
    'AUTH_REQUIRE_EMAIL_VERIFICATION=true needs RESEND_API_KEY and AUTH_EMAIL_FROM. Without a sender, every new account would be locked out.',
  );
}

/** Passwords shorter than this are refused at sign-up and reset. */
export const MIN_PASSWORD_LENGTH = 10;
/** Passwords longer than this are refused, so hashing cost stays bounded. */
export const MAX_PASSWORD_LENGTH = 128;

function runInBackground(promise: Promise<unknown>): void {
  const settled = promise.then(
    () => undefined,
    (error: unknown) => {
      console.error('[auth] background task failed', error);
    },
  );
  // Keeps a Vercel Function alive until the mail is sent without making the
  // response wait. Outside Vercel waitUntil has no request context and does
  // nothing; the promise still settles on its own.
  waitUntil(settled);
}

/** Security notices. Without Resend they are skipped, and the skip is logged. */
function sendNotice(to: string | undefined, mail: MailContent): void {
  if (to === undefined || to === '') return;
  if (sendMail === undefined) {
    console.warn(`[auth] notice "${mail.subject}" skipped: no mail sender`);
    return;
  }
  runInBackground(sendMail({ to, ...mail }));
}

const socialProviders: NonNullable<BetterAuthOptions['socialProviders']> = {};
if (env.google !== undefined) {
  const { nativeClientIds, ...google } = env.google;
  // The web client id comes first: Better Auth uses it for the redirect flow.
  // The iOS and Android ids are extra ID-token audiences for the app.
  socialProviders.google = {
    ...google,
    clientId: nativeClientIds.length === 0 ? google.clientId : [google.clientId, ...nativeClientIds],
  };
}
if (env.apple !== undefined) {
  const { appBundleIdentifier, ...apple } = env.apple;
  socialProviders.apple = {
    ...apple,
    // Web sign-in sends an ID token minted for the Services ID (clientId);
    // the native iOS sheet mints one for the app's bundle id. Accept both.
    audience: appBundleIdentifier === undefined ? apple.clientId : [appBundleIdentifier, apple.clientId],
  };
}

const baseOrigin = new URL(env.baseURL);

/** The Origin the native app sends (the scheme in apps/mobile/app.config.ts). */
export const NATIVE_APP_ORIGIN = env.nativeAppOrigin;

/**
 * Origins Payload accepts for CORS and CSRF: the API host itself, the
 * storefront when it is a different host, and the extra trusted origins.
 */
export const PAYLOAD_ORIGINS: string[] = [
  ...new Set(
    [baseOrigin.origin, env.siteURL, env.adminURL, ...env.trustedOrigins]
      .filter((origin): origin is string => origin !== undefined)
      .filter((origin) => /^https?:\/\//.test(origin))
      .map((origin) => new URL(origin).origin),
  ),
];

const plugins = [
  passkey({
    // The RP id must be a registrable suffix of every page that runs a
    // ceremony; a storefront on another site needs BETTER_AUTH_URL on a
    // shared parent domain.
    rpID: baseOrigin.hostname,
    rpName: 'ATELIER',
    // WebAuthn reports the page's origin, which is the storefront when it is
    // not the API host, so every Payload origin is accepted.
    origin: PAYLOAD_ORIGINS,
  }),
  // Staff two-factor, opt-in for every role (docs/AUTH-CONTRACT.md). TOTP with backup
  // codes; any account may enrol from its admin account page, and once
  // enrolled every password sign-in stops at `twoFactorRedirect` until the
  // second factor is verified. Passkey sign-in already proves two factors.
  twoFactor({
    issuer: 'ATELIER',
    // An enrolment only counts once the user has entered a code from it.
    skipVerificationOnEnable: false,
  }),
  // Native sessions: sign-in answers with `set-auth-token`, and the app sends
  // `Authorization: Bearer` afterwards (docs/AUTH-CONTRACT.md).
  bearer(),
  jwt({
    jwks: { keyPairConfig: { alg: 'EdDSA', crv: 'Ed25519' } },
    jwt: {
      issuer: baseOrigin.origin,
      audience: baseOrigin.origin,
      expirationTime: '15m',
      // The subject is the user id; only the email, name and role ride along,
      // so a verifier never sees more of the account than it needs. Medusa
      // copies email and name onto its customer at each sign-in (prompt 3 M2,
      // apps/medusa/src/identity/session.ts). `stripe_customer_id` rides along
      // once the user has one, and the same exchange copies it into the Medusa
      // customer's metadata, so Medusa's Stripe provider reuses that customer
      // instead of creating a second (docs/adr/0015-commerce-and-stripe-boundary.md).
      // A customer id is an identifier, not a credential.
      definePayload: ({ user }) => {
        const stripeCustomerId = (user as { stripeCustomerId?: unknown }).stripeCustomerId;
        // Better Auth's phoneNumber plugin fields, once that plugin is on.
        // Medusa keeps the number only when it is verified, and verification
        // is never SMS consent (apps/medusa/src/identity/session.ts).
        const { phoneNumber, phoneNumberVerified } = user as { phoneNumber?: unknown; phoneNumberVerified?: unknown };
        return {
          email: user.email,
          // Medusa refuses unverified addresses in production (docs/AUTH-CONTRACT.md, "Verification").
          email_verified: user.emailVerified === true,
          name: typeof user.name === 'string' ? user.name : '',
          role: typeof user.role === 'string' ? user.role : DEFAULT_ROLE,
          ...(typeof stripeCustomerId === 'string' && stripeCustomerId !== '' ? { stripe_customer_id: stripeCustomerId } : {}),
          ...(typeof phoneNumber === 'string' && phoneNumber !== '' ? { phone_number: phoneNumber, phone_number_verified: phoneNumberVerified === true } : {}),
        };
      },
    },
    // No `set-auth-jwt` header on ordinary session calls; a client that needs
    // a JWT asks `/token` for one.
    disableSettingJwtHeader: true,
  }),
];

export const betterAuthOptions = {
  appName: 'ATELIER',
  baseURL: env.baseURL,
  basePath: `${PAYLOAD_API_ROUTE}${AUTH_BASE_PATH}`,
  secret: env.secret,
  // Apple's web flow posts the callback from appleid.apple.com (form_post).
  // The native origin is trusted on every deployment: the app is first-party
  // and React Native sends no Origin of its own.
  trustedOrigins: [
    ...new Set([
      ...PAYLOAD_ORIGINS,
      NATIVE_APP_ORIGIN,
      ...(env.apple === undefined ? [] : ['https://appleid.apple.com']),
      ...env.trustedOrigins,
    ]),
  ],
  advanced: {
    // Payload's Postgres ids are serial integers.
    database: { generateId: 'serial' },
    backgroundTasks: { handler: runInBackground },
  },
  rateLimit: {
    // Better Auth turns this on in production by default. Rows go to the
    // database: per-instance memory does not hold across Vercel Functions.
    storage: 'database',
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 3 },
      '/request-password-reset': { window: 60, max: 3 },
    },
  },
  user: {
    additionalFields: {
      // Never set by the client (`input: false`); an admin changes it in
      // Payload, where the field is admin-only.
      role: { type: 'string', defaultValue: DEFAULT_ROLE, input: false },
      // Optional contact detail, never a login identifier or session/JWT claim.
      profilePhone: profilePhoneAuthField,
    },
    changeEmail: {
      enabled: sendMail !== undefined,
      ...(sendMail === undefined
        ? {}
        : {
            sendChangeEmailConfirmation: async ({ newEmail, url, user }) => {
              await sendMail({ to: user.email, ...changeEmailMail(newEmail, url) });
            },
          }),
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      // Never skip the provider's email_verified check.
      trustedProviders: [],
      requireLocalEmailVerified: true,
      // Explicit linkSocial only: Apple's private relay address never matches.
      allowDifferentEmails: true,
      allowUnlinkingAll: false,
      updateUserInfoOnLink: false,
    },
    encryptOAuthTokens: true,
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    revokeSessionsOnPasswordReset: true,
    requireEmailVerification: env.requireEmailVerification,
    ...(sendMail === undefined
      ? {}
      : {
          sendResetPassword: async ({ user, url }) => {
            await sendMail({ to: user.email, ...resetPasswordMail(url) });
          },
        }),
  },
  ...(sendMail === undefined
    ? {}
    : {
        emailVerification: {
          // sendOnSignIn has no default; without it an account that signed up
          // while mail was down never gets another link.
          sendOnSignIn: true,
          sendOnSignUp: true,
          sendVerificationEmail: async ({ user, url }) => {
            await sendMail({ to: user.email, ...verifyEmailMail(url) });
          },
        },
      }),
  socialProviders,
  plugins,
  databaseHooks: {
    user: profilePhoneAuthHooks,
    account: {
      create: {
        after: async (account, ctx) => {
          // A method added to an account older than a few minutes is a link,
          // not a sign-up, and the owner gets a notice.
          if (ctx === undefined || ctx === null) return;
          const user = await ctx.context.internalAdapter.findUserById(String(account.userId));
          if (user === null || Date.now() - new Date(user.createdAt).getTime() < 5 * 60 * 1000) return;
          sendNotice(user.email, signInMethodAddedMail(account.providerId));
        },
      },
      delete: {
        after: async (account, ctx) => {
          if (ctx?.path !== '/unlink-account') return;
          const user = await ctx.context.internalAdapter.findUserById(String(account.userId));
          sendNotice(user?.email, signInMethodRemovedMail(account.providerId));
        },
      },
    },
  },
} satisfies BetterAuthOptions;
