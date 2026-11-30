// Forward only Stripe sandbox events to the two ATELIER development services.
// The CLI reads its key from process environment, never command-line arguments.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { loadEnv } from './env.mjs';

const settings = { ...process.env };
loadEnv({ env: settings });

const secret = settings.STRIPE_SECRET_KEY ?? '';
if (
  settings.APP_ENV !== 'development'
  || !/^(?:sk|rk)_test_[a-z0-9_]+$/i.test(secret)
  || [settings.STRIPE_LIVE_MODE, settings.STRIPE_ALLOW_LIVE_MODE].some((value) => /^(true|1|yes)$/i.test(value?.trim() ?? ''))
) {
  console.error('ATELIER Stripe forwarding requires a development environment and a test-only key.');
  process.exit(1);
}

const payments = [
  'payment_intent.created',
  'payment_intent.processing',
  'payment_intent.requires_action',
  'payment_intent.amount_capturable_updated',
  'payment_intent.partially_funded',
  'payment_intent.succeeded',
  'payment_intent.payment_failed',
  'payment_intent.canceled',
];
const customers = ['customer.created', 'customer.updated', 'customer.deleted'];
const destinations = [
  ['Medusa', 'http://localhost:9000/hooks/payment/stripe_stripe', payments],
  ['Payload', 'http://localhost:3000/payload-api/auth/stripe/webhook', customers],
];
const env = { STRIPE_API_KEY: secret };
for (const key of ['PATH', 'HOME', 'LANG', 'TERM', 'XDG_CONFIG_HOME', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'SSL_CERT_FILE', 'SSL_CERT_DIR']) {
  if (process.env[key]) env[key] = process.env[key];
}
const children = new Set();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
}

for (const [name, destination, events] of destinations) {
  const child = spawn('stripe', ['listen', '--forward-to', destination, '--events', events.join(',')], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => {
      const safe = line.replace(/\b(?:whsec_|(?:sk|rk|pk)_(?:test|live)_)[a-z\d_-]+/gi, '[redacted]');
      console.log(`[${name}] ${safe}`);
    });
  }
  child.on('error', () => {
    console.error(`[${name}] Could not start the Stripe CLI. Check that stripe is on PATH.`);
    stop(1);
  });
  child.on('exit', (code) => {
    children.delete(child);
    if (!stopping) {
      console.error(`[${name}] Stripe forwarding stopped.`);
      stop(code || 1);
    }
  });
}
process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));
