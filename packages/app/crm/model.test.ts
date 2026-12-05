import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { communicationOf, customerListQuery, MAX_QUERY_LENGTH, NO_FILTERS, opensCrm, optedIn } from './model.ts';

describe('customerListQuery', () => {
  it('sends only the filters that are set, sorted by name, 25 a page', () => {
    assert.equal(customerListQuery(NO_FILTERS), 'limit=25&sort=name');
    const query = new URLSearchParams(customerListQuery({ q: '  ada@example.com ', segment: 'vip', mine: true, page: 3 }));
    assert.equal(query.get('q'), 'ada@example.com');
    assert.equal(query.get('segment'), 'vip');
    assert.equal(query.get('advisor'), 'me');
    assert.equal(query.get('page'), '3');
  });

  it('cuts a search to the length the server accepts', () => {
    const query = new URLSearchParams(customerListQuery({ ...NO_FILTERS, q: 'a'.repeat(MAX_QUERY_LENGTH + 30) }));
    assert.equal(query.get('q')?.length, MAX_QUERY_LENGTH);
  });
});

describe('opensCrm', () => {
  it('opens for admins, ops and advisors only', () => {
    for (const role of ['admin', 'ops', 'sales-rep', 'designer']) assert.equal(opensCrm(role), true, role);
    for (const role of ['customer', 'merchandiser', undefined, '']) assert.equal(opensCrm(role), false, String(role));
  });
});

describe('communicationOf', () => {
  it('reads each channel as off unless the server says true', () => {
    assert.deepEqual(communicationOf({ communication: { email: true, sms: 'yes', consentUpdatedAt: '2026-12-01T10:00:00.000Z' } }), {
      email: true,
      sms: false,
      push: false,
      consentUpdatedAt: '2026-12-01T10:00:00.000Z',
    });
    assert.deepEqual(communicationOf({}), { email: false, sms: false, push: false, consentUpdatedAt: null });
    assert.deepEqual(communicationOf(null), { email: false, sms: false, push: false, consentUpdatedAt: null });
  });

  it('lists the opted-in channels in a fixed order', () => {
    assert.deepEqual(optedIn({ push: true, email: true, sms: false }), ['email', 'push']);
  });
});
