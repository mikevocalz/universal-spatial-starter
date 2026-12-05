/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import { crmCopy, marketingCopy } from '../../copy/crm';
import { AccountCrmSection } from '../crm/AccountCrm';
import { CustomerScreen } from '../crm/CustomerScreen';
import { CustomersScreen } from '../crm/CustomersScreen';
import { renderScreen } from './render';
import { SIGNED_IN_USER, resetSession, setSession } from './session';

jest.mock('../../account/auth-client', () => ({
  ...jest.requireActual('./session').authClientMock,
  payloadTransport: () => ({ baseUrl: 'http://payload.test', credentials: 'omit' as const }),
}));

// The kit Switch (SwiftUI's Toggle on iOS) and Textarea (a native text view)
// render inert under jest (mocks/native-views.tsx). React Native's own switch
// and text input stand in, with the same props, so the test can read, flip
// and type into them by their labels.
jest.mock('@acme/ui', () => {
  const actual = jest.requireActual('@acme/ui');
  const { Switch: NativeSwitch, TextInput } = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return {
    ...actual,
    Switch: ({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (next: boolean) => void; disabled?: boolean }) =>
      createElement(NativeSwitch, { accessibilityLabel: label, value, onValueChange: onChange, disabled }),
    Textarea: ({ label, value, onChangeText }: { label: string; value: string; onChangeText: (next: string) => void }) =>
      createElement(TextInput, { accessibilityLabel: label, value, onChangeText }),
  };
});

type Route = (url: URL, init: RequestInit | undefined) => { status?: number; body: unknown } | undefined;

/** Answers Payload calls from `route`; anything it does not answer fails like a dropped connection. */
function payload(route: Route): jest.Mock {
  const mock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const answer = route(url, init);
    if (answer === undefined) throw new TypeError('Network request failed');
    return Response.json(answer.body, { status: answer.status ?? 200 });
  });
  globalThis.fetch = mock;
  return mock;
}

const STAFF = { user: { id: 7, role: 'sales-rep' } };
const PERMISSIONS = { canAddNote: true, canEditSegments: true, canAssignAdvisor: false, canEditLocation: false, canExport: false };
const ROW = {
  id: '12',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  createdAt: '2026-11-01T10:00:00.000Z',
  commerceLinked: true,
  segments: ['vip'],
  advisor: { id: '7', name: 'Rhea Rep' },
  location: { city: 'London', region: null, country: 'GB' },
  consent: { email: true, sms: false, push: false },
};
const RECORD = {
  customer: { ...ROW, medusaCustomerId: 'cus_01ADA', location: { ...ROW.location, timeZone: 'Europe/London' }, consentUpdatedAt: '2026-11-02T10:00:00.000Z' },
  commerce: {
    state: 'ok',
    orders: [{ id: 'order_1', displayId: 41, status: 'pending', paymentStatus: 'captured', fulfillmentStatus: 'not_fulfilled', createdAt: '2026-11-03T10:00:00.000Z', currencyCode: 'usd', total: 1200 }],
    hasMoreOrders: false,
    returns: [{ id: 'ret_1', orderId: 'order_1', displayId: 3, status: 'requested', createdAt: '2026-11-04T10:00:00.000Z', receivedAt: null, refundAmount: null }],
  },
  quotes: { items: [{ id: '5', title: 'Living room proposal', status: 'sent', total: 4800, currencyCode: 'usd', createdAt: '2026-11-05T10:00:00.000Z', staff: { id: '7', name: 'Rhea Rep' } }], hasMore: false },
  appointments: { items: [], hasMore: false },
  conversations: { items: [], hasMore: false },
  notes: { items: [{ id: '9', kind: 'call', body: 'Wants the oak finish.', createdAt: '2026-11-06T10:00:00.000Z', author: { id: '7', name: 'Rhea Rep' } }], hasMore: false },
  activity: [
    { kind: 'note', id: '9', at: '2026-11-06T10:00:00.000Z', label: 'Call logged' },
    { kind: 'appointment', id: '9', at: '2026-11-05T10:00:00.000Z', label: 'Consultation booked' },
  ],
  permissions: PERMISSIONS,
};

beforeEach(() => resetSession());

describe('CustomersScreen (native)', () => {
  it('asks a signed-out visitor to sign in and calls nothing', async () => {
    const fetch = payload(() => undefined);
    await renderScreen(<CustomersScreen />);
    expect(screen.getByRole('header', { name: crmCopy.signedOutHeading })).toBeOnTheScreen();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tells a customer the records are for staff without listing anyone', async () => {
    setSession({ user: SIGNED_IN_USER });
    const fetch = payload((url) => (url.pathname === '/payload-api/users/me' ? { body: { user: { id: 3, role: 'customer' } } } : undefined));
    await renderScreen(<CustomersScreen />);
    expect(await screen.findByRole('header', { name: crmCopy.notStaffHeading })).toBeOnTheScreen();
    expect(fetch.mock.calls.map(([input]) => new URL(String(input)).pathname)).toEqual(['/payload-api/users/me']);
  });

  it('lists the advisor’s customers and narrows to their own on request', async () => {
    setSession({ user: SIGNED_IN_USER });
    const lists: URLSearchParams[] = [];
    payload((url) => {
      if (url.pathname === '/payload-api/users/me') return { body: STAFF };
      if (url.pathname === '/payload-api/users/crm') {
        lists.push(url.searchParams);
        return { body: { customers: [ROW], page: 1, totalPages: 1, totalDocs: 1, permissions: PERMISSIONS } };
      }
      return undefined;
    });
    await renderScreen(<CustomersScreen />);
    expect(await screen.findByText('Ada Lovelace')).toBeOnTheScreen();
    expect(screen.getByText('ada@example.com')).toBeOnTheScreen();
    expect(screen.getByText(`VIP · ${crmCopy.linked}`)).toBeOnTheScreen();
    expect(lists[0]?.get('sort')).toBe('name');
    await act(async () => fireEvent(screen.getByRole('switch', { name: crmCopy.mineOnly }), 'valueChange', true));
    expect(lists.at(-1)?.get('advisor')).toBe('me');
  });
});

describe('CustomerScreen (native)', () => {
  it('shows the profile, Medusa orders and returns, quotes and notes, and adds a note', async () => {
    setSession({ user: SIGNED_IN_USER });
    const posted: unknown[] = [];
    payload((url, init) => {
      if (url.pathname === '/payload-api/users/me') return { body: STAFF };
      if (url.pathname === '/payload-api/users/12/crm') return { body: RECORD };
      if (url.pathname === '/payload-api/users/12/crm/notes' && init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body)));
        return { status: 201, body: { note: { id: '10', kind: 'note', body: 'Sent swatches.', createdAt: '2026-11-07T10:00:00.000Z', author: { id: '7', name: 'Rhea Rep' } } } };
      }
      return undefined;
    });
    await renderScreen(<CustomerScreen id="12" />);
    expect(await screen.findByRole('header', { name: 'Ada Lovelace' })).toBeOnTheScreen();
    expect(screen.getByText('Order #41')).toBeOnTheScreen();
    expect(screen.getByText('$1,200.00')).toBeOnTheScreen();
    expect(screen.getByText('Return #3')).toBeOnTheScreen();
    expect(screen.getByText('Living room proposal')).toBeOnTheScreen();
    expect(screen.getByText('Wants the oak finish.')).toBeOnTheScreen();
    expect(screen.getByText(crmCopy.noAppointments)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: crmCopy.activityHeading })).toBeOnTheScreen();
    expect(screen.getByText('Call logged')).toBeOnTheScreen();
    expect(screen.getByText('Consultation booked')).toBeOnTheScreen();

    await act(async () => fireEvent.changeText(screen.getByLabelText(crmCopy.noteLabel), 'Sent swatches.'));
    await act(async () => fireEvent.press(screen.getByRole('button', { name: crmCopy.addNote })));
    expect(posted).toEqual([{ kind: 'note', body: 'Sent swatches.' }]);
    expect(await screen.findByText(crmCopy.noteAdded)).toBeOnTheScreen();
  });

  it('removes an open record when the signed-in account changes and rechecks the new role', async () => {
    setSession({ user: SIGNED_IN_USER });
    let allowRecord = true;
    const fetch = payload((url) => {
      if (url.pathname === '/payload-api/users/me') return { body: allowRecord ? STAFF : { user: { id: 88, role: 'customer' } } };
      if (url.pathname === '/payload-api/users/12/crm' && allowRecord) return { body: RECORD };
      return undefined;
    });
    const { rerender } = await renderScreen(<CustomerScreen id="12" />);
    expect(await screen.findByRole('header', { name: 'Ada Lovelace' })).toBeOnTheScreen();

    allowRecord = false;
    setSession({ user: { ...SIGNED_IN_USER, id: 'user_other', email: 'other@example.test' } });
    await rerender(<CustomerScreen id="12" />);
    expect(screen.queryByText('Wants the oak finish.')).not.toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: crmCopy.notStaffHeading })).toBeOnTheScreen();
    expect(fetch.mock.calls.map(([input]) => new URL(String(input)).pathname)).toEqual([
      '/payload-api/users/me',
      '/payload-api/users/12/crm',
      '/payload-api/users/me',
    ]);
  });

  it('reads a customer outside the caller’s scope as not available', async () => {
    setSession({ user: SIGNED_IN_USER });
    payload((url) => {
      if (url.pathname === '/payload-api/users/me') return { body: STAFF };
      if (url.pathname === '/payload-api/users/99/crm') return { status: 404, body: { errors: [{ message: 'Not found.' }] } };
      return undefined;
    });
    await renderScreen(<CustomerScreen id="99" />);
    expect(await screen.findByRole('header', { name: crmCopy.notFoundHeading })).toBeOnTheScreen();
    expect(screen.queryByText('Order #41')).not.toBeOnTheScreen();
  });

  it('says the store is unreachable without hiding the rest of the record', async () => {
    setSession({ user: SIGNED_IN_USER });
    payload((url) => {
      if (url.pathname === '/payload-api/users/me') return { body: STAFF };
      if (url.pathname === '/payload-api/users/12/crm') return { body: { ...RECORD, commerce: { state: 'unavailable', message: 'The store did not answer.' } } };
      return undefined;
    });
    await renderScreen(<CustomerScreen id="12" />);
    expect(await screen.findByText(crmCopy.ordersUnavailable('The store did not answer.'))).toBeOnTheScreen();
    expect(screen.getByText('Living room proposal')).toBeOnTheScreen();
  });
});

describe('AccountCrmSection (native)', () => {
  it('lets a customer opt in to one channel and shows what the server saved', async () => {
    const patches: unknown[] = [];
    payload((url, init) => {
      if (url.pathname === '/payload-api/users/me') return { body: { user: { id: 3, role: 'customer', communication: { email: false, sms: false, push: false } } } };
      if (url.pathname === '/payload-api/users/3' && init?.method === 'PATCH') {
        patches.push(JSON.parse(String(init.body)));
        return { body: { doc: { id: 3, communication: { email: true, sms: false, push: false, consentUpdatedAt: '2026-12-04T10:00:00.000Z' } } } };
      }
      return undefined;
    });
    await renderScreen(<AccountCrmSection />);
    const email = await screen.findByRole('switch', { name: marketingCopy.email });
    expect(email).toHaveProp('value', false);
    await act(async () => fireEvent(email, 'valueChange', true));
    expect(patches).toEqual([{ communication: { email: true } }]);
    expect(screen.getByRole('switch', { name: marketingCopy.email })).toHaveProp('value', true);
    expect(screen.getByRole('switch', { name: marketingCopy.sms })).toHaveProp('value', false);
  });

  it('puts a switch back when the save is refused', async () => {
    payload((url, init) => {
      if (url.pathname === '/payload-api/users/me') return { body: { user: { id: 3, role: 'customer', communication: { email: false } } } };
      if (init?.method === 'PATCH') return { status: 403, body: { errors: [{ message: 'Forbidden' }] } };
      return undefined;
    });
    await renderScreen(<AccountCrmSection />);
    await act(async () => fireEvent(await screen.findByRole('switch', { name: marketingCopy.sms }), 'valueChange', true));
    expect(screen.getByText(marketingCopy.saveFailed)).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: marketingCopy.sms })).toHaveProp('value', false);
  });

  it('gives staff the way in to customer records instead of marketing choices', async () => {
    payload((url) => (url.pathname === '/payload-api/users/me' ? { body: { user: { id: 7, role: 'designer' } } } : undefined));
    await renderScreen(<AccountCrmSection />);
    expect(await screen.findByText(crmCopy.accountRow)).toBeOnTheScreen();
    expect(screen.queryByText(marketingCopy.heading)).not.toBeOnTheScreen();
  });
});
