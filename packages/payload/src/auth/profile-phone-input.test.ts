import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseProfilePhone } from './profile-phone-input.ts';

test('normalizes local and international contact numbers, without inferring consent or verification', () => {
  assert.equal(parseProfilePhone('(212) 555-0123'), '+12125550123');
  assert.equal(parseProfilePhone('1 212-555.0123'), '+12125550123');
  assert.equal(parseProfilePhone('+44 20 7946 0000'), '+442079460000');
});
test('blank clears; rejects ambiguous, excessive or non-phone input', () => {
  for (const empty of [null, '', '  ']) assert.equal(parseProfilePhone(empty), null);
  for (const invalid of [undefined, false, {}, '123', '00441234123412', '2125550123 x99', '+0123456789', '+1234567890123456', '+12125550123' + ' '.repeat(45)]) {
    assert.equal(parseProfilePhone(invalid), undefined);
  }
});
