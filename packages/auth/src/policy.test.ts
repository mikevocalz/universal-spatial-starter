import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appURL } from './paths.ts';
import { PASSWORD_MIN_LENGTH, isPlausibleEmail, passwordProblem } from './policy.ts';

test('passwords shorter than the minimum or longer than 128 are flagged', () => {
  assert.equal(passwordProblem('x'.repeat(PASSWORD_MIN_LENGTH - 1)), 'short');
  assert.equal(passwordProblem('x'.repeat(PASSWORD_MIN_LENGTH)), undefined);
  assert.equal(passwordProblem('x'.repeat(129)), 'long');
});

test('email shape check catches typos and allows ordinary addresses', () => {
  assert.equal(isPlausibleEmail('ada@example.com'), true);
  assert.equal(isPlausibleEmail('  ada@example.co.uk '), true);
  assert.equal(isPlausibleEmail('ada.example.com'), false);
  assert.equal(isPlausibleEmail('ada@example'), false);
  assert.equal(isPlausibleEmail('a da@example.com'), false);
});

test('appURL builds absolute callback URLs with query', () => {
  assert.equal(appURL('https://shop.example', '/account', { verified: '1' }), 'https://shop.example/account?verified=1');
  assert.equal(appURL('https://shop.example/', '/account/reset-password'), 'https://shop.example/account/reset-password');
});
