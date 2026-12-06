// Metro uses the platform authenticator, never the browser WebAuthn SDK.
export * from './index.shared.ts';
export { createAuthCore as createAuth } from './src/createAuth.ts';
