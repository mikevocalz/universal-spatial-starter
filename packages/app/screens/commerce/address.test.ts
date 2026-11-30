import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addressProblems, toStoreAddress, type AddressForm } from './address.ts';

const ada: AddressForm = { email: 'ada@atelier.test', firstName: 'Ada', lastName: 'Guest', address1: '1 Main Street', address2: '', city: 'New York', state: 'ny', postcode: '10001', phone: '' };

describe('checkout address', () => {
  it('accepts a complete US address and sends Medusa its province code', () => {
    assert.deepEqual(addressProblems(ada), {});
    assert.deepEqual(toStoreAddress({ ...ada, address2: ' Floor 3 ' }), {
      first_name: 'Ada', last_name: 'Guest', address_1: '1 Main Street', address_2: 'Floor 3', city: 'New York', province: 'us-ny', postal_code: '10001', country_code: 'us', phone: undefined,
    });
  });

  it('names each missing or malformed field', () => {
    const problems = addressProblems({ ...ada, email: 'ada@', city: ' ', postcode: '1000', state: 'New York' });
    assert.deepEqual(Object.keys(problems).sort(), ['city', 'email', 'postcode', 'state']);
    assert.match(problems.city!, /city/i);
  });
});
