import test from 'node:test';
import assert from 'node:assert/strict';
import { authContinuation, roomReturnToken, webReturnPath, withContinuation } from './room-return.ts';

test('restores consultations after email sign-in or verification', () => {
  assert.equal(withContinuation('/account/verify-email?email=a', 'consultations'), '/account/verify-email?email=a&from=consultations');
  assert.equal(webReturnPath('consultations'), '/consultations');
  assert.equal(webReturnPath(authContinuation('call-42')), '/consultations/42/call');
  assert.equal(authContinuation('call-42/other'), undefined);
  assert.equal(authContinuation('//elsewhere.example'), undefined);
});

test('restores only valid room measurements', () => {
  assert.equal(webReturnPath(roomReturnToken('new', { w: 4100, d: 3600, h: 9999, measured: 'ar-plane' })), '/spaces/new?w=4100&d=3600&measured=ar-plane');
  assert.equal(webReturnPath('room-42'), '/spaces/42');
  assert.equal(webReturnPath('room-../outside'), '/account');
});
