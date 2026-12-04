// The CommerceProvider contract, written against the interface only, so any
// adapter can run it. `settle` stands in for the payment provider: the demo
// store's confirmDemoPayment, or a test double for a real backend.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCommerceError, type CommerceErrorCode } from '../errors.ts';
import type { Address, CommerceProvider } from '../types.ts';

export interface ContractFixture {
  readonly provider: CommerceProvider;
  /** A variant in stock with a price, and a second one. */
  readonly variantA: string;
  readonly variantB: string;
  readonly settle: (cartId: string, outcome: 'succeeded' | 'failed') => void | Promise<void>;
}

const ADDRESS: Address = {
  firstName: 'Test',
  lastName: 'Buyer',
  address1: '1 Example Street',
  city: 'Springfield',
  province: 'NY',
  postalCode: '10001',
  countryCode: 'us',
};

async function rejectsWith(promise: Promise<unknown>, code: CommerceErrorCode): Promise<void> {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(isCommerceError(error), `expected a CommerceError, got ${String(error)}`);
    assert.equal(error.code, code);
    return true;
  });
}

const isMinor = (value: { amount: number; currency: string }) => Number.isSafeInteger(value.amount) && /^[A-Z]{3}$/.test(value.currency);

export function runCommerceContract(name: string, make: () => ContractFixture | Promise<ContractFixture>): void {
  const checkout = async (f: ContractFixture) => {
    const quote = await f.provider.createCart([{ variantId: f.variantA, quantity: 2 }]);
    const option = quote.shippingOptions[0];
    assert.ok(option, 'the backend offers a shipping option');
    const session = await f.provider.startCheckout({ cartId: quote.cartId, email: 'buyer@example.com', shippingAddress: ADDRESS, shippingOptionId: option.id });
    return { quote, session };
  };

  test(`${name}: catalog prices are integers in minor units`, async () => {
    const { provider } = await make();
    const page = await provider.listProducts({ limit: 10 });
    assert.ok(page.products.length > 0);
    for (const product of page.products) for (const variant of product.variants) if (variant.price !== null) assert.ok(isMinor(variant.price));
    assert.equal(await provider.getProduct('no-such-handle'), null);
  });

  test(`${name}: the backend prices the cart; a client price is refused before it travels`, async () => {
    const f = await make();
    const quote = await f.provider.createCart([{ variantId: f.variantA, quantity: 1 }]);
    assert.equal(quote.lines.length, 1);
    assert.ok(isMinor(quote.subtotal) && isMinor(quote.total));
    assert.equal(quote.lines[0]?.subtotal.amount, (quote.lines[0]?.unitPrice.amount ?? 0) * 1);
    // Typed as a plain line, so the extra unitPrice reaches the provider the way an untyped caller would send it.
    const lineWithPrice = { variantId: f.variantA, quantity: 1, unitPrice: 1 };
    const smuggled: { variantId: string; quantity: number }[] = [lineWithPrice];
    await rejectsWith(f.provider.createCart(smuggled), 'invalid_input');
    await rejectsWith(f.provider.setLines(quote.cartId, smuggled), 'invalid_input');
  });

  test(`${name}: lines fold, replace and remove`, async () => {
    const f = await make();
    const quote = await f.provider.createCart([
      { variantId: f.variantA, quantity: 1 },
      { variantId: f.variantA, quantity: 2 },
    ]);
    assert.equal(quote.lines.length, 1);
    assert.equal(quote.itemCount, 3);
    const next = await f.provider.setLines(quote.cartId, [
      { variantId: f.variantA, quantity: 0 },
      { variantId: f.variantB, quantity: 4 },
    ]);
    assert.deepEqual(
      next.lines.map((l) => [l.variantId, l.quantity]),
      [[f.variantB, 4]],
    );
    assert.deepEqual(await f.provider.getQuote(quote.cartId), next);
    await rejectsWith(f.provider.setLines(quote.cartId, [{ variantId: f.variantA, quantity: 100 }]), 'invalid_input');
    await rejectsWith(f.provider.setLines(quote.cartId, [{ variantId: f.variantA, quantity: 1.5 }]), 'invalid_input');
    await rejectsWith(f.provider.getQuote('cart missing'), 'invalid_input');
  });

  test(`${name}: checkout validates its input and needs lines`, async () => {
    const f = await make();
    const empty = await f.provider.createCart();
    await rejectsWith(
      f.provider.startCheckout({ cartId: empty.cartId, email: 'not-an-email', shippingAddress: ADDRESS, shippingOptionId: 'so_x' }),
      'invalid_input',
    );
    await rejectsWith(
      f.provider.startCheckout({ cartId: empty.cartId, email: 'buyer@example.com', shippingAddress: { ...ADDRESS, countryCode: 'USA' }, shippingOptionId: 'so_x' }),
      'invalid_input',
    );
    const options = (await f.provider.setLines(empty.cartId, [{ variantId: f.variantA, quantity: 1 }])).shippingOptions;
    await f.provider.setLines(empty.cartId, []);
    await rejectsWith(
      f.provider.startCheckout({ cartId: empty.cartId, email: 'buyer@example.com', shippingAddress: ADDRESS, shippingOptionId: options[0]?.id ?? 'so_x' }),
      'not_ready',
    );
  });

  test(`${name}: the session charges the backend's total, and nothing is paid until the provider says so`, async () => {
    const f = await make();
    const { quote, session } = await checkout(f);
    assert.equal(session.payment.amount.amount, session.quote.total.amount);
    assert.ok(session.quote.shipping !== null, 'shipping is priced once an option is chosen');
    assert.ok(session.quote.total.amount >= quote.subtotal.amount);
    const before = await f.provider.completeCheckout(quote.cartId);
    assert.notEqual(before.state, 'paid');
    assert.equal(before.orderId, null);
    await f.settle(quote.cartId, 'succeeded');
    const paid = await f.provider.completeCheckout(quote.cartId);
    assert.equal(paid.state, 'paid');
    assert.ok(paid.orderId);
    const again = await f.provider.completeCheckout(quote.cartId);
    assert.equal(again.orderId, paid.orderId, 'completing twice answers the same order');
    const read = await f.provider.getOrderStatus(paid.orderId);
    assert.equal(read.orderId, paid.orderId);
    assert.equal(read.state, 'paid');
    assert.deepEqual(read.total, paid.total);
    await rejectsWith(f.provider.setLines(quote.cartId, [{ variantId: f.variantA, quantity: 1 }]), 'conflict');
  });

  test(`${name}: a declined payment makes no order`, async () => {
    const f = await make();
    const { quote } = await checkout(f);
    await f.settle(quote.cartId, 'failed');
    const status = await f.provider.completeCheckout(quote.cartId);
    assert.equal(status.state, 'payment_failed');
    assert.equal(status.orderId, null);
  });

  test(`${name}: a refund is requested for bought lines only`, async () => {
    const f = await make();
    const { quote } = await checkout(f);
    await f.settle(quote.cartId, 'succeeded');
    const order = await f.provider.completeCheckout(quote.cartId);
    const orderId = order.orderId!;
    const lineId = quote.lines[0]!.id;
    const returnOption = quote.shippingOptions[0]!.id;
    await rejectsWith(f.provider.requestRefund({ orderId, lines: [], returnShippingOptionId: returnOption }), 'invalid_input');
    await rejectsWith(f.provider.requestRefund({ orderId, lines: [{ lineId, quantity: 3 }], returnShippingOptionId: returnOption }), 'invalid_input');
    await rejectsWith(f.provider.requestRefund({ orderId: 'order_missing', lines: [{ lineId, quantity: 1 }], returnShippingOptionId: returnOption }), 'not_found');
    const result = await f.provider.requestRefund({ orderId, lines: [{ lineId, quantity: 1 }], returnShippingOptionId: returnOption, note: 'Wrong size' });
    assert.equal(result.state, 'requested');
    assert.ok(result.requestId);
    await rejectsWith(f.provider.getOrderStatus('order_missing'), 'not_found');
  });
}
