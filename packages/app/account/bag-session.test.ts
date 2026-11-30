import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bagSessionAction } from './bag-session.ts';

describe('bagSessionAction', () => {
  it('hands the guest cart over on sign-in, and only a guest cart', () => {
    assert.deepEqual(bagSessionAction('u1', { cartId: 'cart_guest', owner: null }), { kind: 'merge', guestCartId: 'cart_guest' });
    assert.deepEqual(bagSessionAction('u1', { cartId: 'cart_account', owner: 'cus_1' }), { kind: 'merge', guestCartId: undefined });
    assert.deepEqual(bagSessionAction('u1', { cartId: null, owner: null }), { kind: 'merge', guestCartId: undefined });
  });

  it("lets go of an account's cart on sign-out, and keeps a guest's", () => {
    assert.deepEqual(bagSessionAction(null, { cartId: 'cart_account', owner: 'cus_1' }), { kind: 'forget' });
    assert.deepEqual(bagSessionAction(null, { cartId: 'cart_guest', owner: null }), { kind: 'none' });
  });
});
