/**
 * Consent prompt and "Analytics and privacy" copy. W5 moves this object into
 * the `account-privacy` Payload global. Copy deck: docs/design/COPY.md,
 * "Analytics and privacy". Keep `collected` and `neverCollected` true to
 * packages/analytics (the event registry, sanitize.ts and the SDK options):
 * they are a promise, not marketing.
 */

export const privacyCopy = {
  title: 'Analytics and privacy',

  // First-visit prompt. The two answers carry the same weight and the same look.
  promptHeading: 'Share usage data?',
  promptBody: 'It tells us which screens and pieces people look at, so we can fix what is slow or confusing. Nothing is sent unless you say yes.',
  promptAccept: 'Share usage data',
  promptDecline: "Don't share",
  promptMore: "See what's collected",

  // Settings screen.
  intro: 'Usage data is off until you turn it on, and you can turn it off at any time. It goes to PostHog, our analytics provider.',
  toggle: 'Share usage data',
  stateOn: 'On. Usage data from this device is sent to PostHog.',
  stateOff: 'Off. Nothing is sent from this device.',
  stateStarting: 'Checking your choice',
  stateUnavailable: 'Analytics is not set up in this build, so nothing is sent whatever you choose.',
  collectedHeading: "What's collected when it's on",
  collected: [
    'The screens and pages you open',
    'The pieces you view, the materials you choose and what goes in your bag, with prices',
    'What you search for, up to 64 characters, with email addresses and phone numbers removed',
    'Device type, operating system, app version and language',
    'Approximate location, country and city, worked out from your connection',
    'A random ID for this device, and your account ID once accounts open',
  ],
  neverHeading: 'Never collected',
  neverCollected: [
    'Passwords, or card and payment details',
    'Your name, email address, phone number or delivery address',
    'Camera frames or photos of your room',
  ],
  replayHeading: 'Session recordings',
  replayBody:
    'On the web, with usage data on, we may record how pages are used to find problems. Recordings hide everything you type, and stop on account, sign-in, checkout, room design and camera screens, including this one. The app does not record sessions.',
} as const;
