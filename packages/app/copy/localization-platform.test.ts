import assert from 'node:assert/strict';
import test from 'node:test';
import * as account from './account-localized.native.ts';
import * as booking from './consultations-localized.native.ts';
import { consultationsCopy } from './consultations.ts';

test('native account views keep the English defaults, without browser-only translation', () => {
  assert.equal(account.signInLanguageCopy('es').title, 'Sign in');
  assert.equal(account.signupLanguageCopy('es').title, 'Create an account');
  assert.equal(account.profilePhoneCopy('es').label, 'Phone number (optional)');
  assert.equal(account.signupAuthError({ status: 400, code: 'INVALID_PROFILE_PHONE' }, 'en'), account.profilePhoneCopy('en').invalid);
});

test('native booking keeps the original date formatting and error text', () => {
  assert.equal(booking.bookingCopyFor('es'), consultationsCopy);
  assert.equal(booking.bookingDisplayTime('timestamp', 'es', (iso) => 'local:' + iso), 'local:timestamp');
  assert.equal(booking.bookingFailureMessage({ message: 'Choose a different time', status: 409 }, 'es'), 'Choose a different time');
});
