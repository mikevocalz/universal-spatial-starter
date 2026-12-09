/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import { cancelSlot, InboxError, listMoveOptions, listMySlots, listOpenSlots, moveSlot } from '../../inbox/api';
import type { Slot } from '../../inbox/types';
import { ConsultationsScreen } from '../inbox/ConsultationsScreen';
import { formatWhen } from '../inbox/parts';
import { renderScreen } from './render';

jest.mock('../../inbox/api', () => ({
  cancelSlot: jest.fn(),
  listMoveOptions: jest.fn(),
  listMySlots: jest.fn(),
  listOpenSlots: jest.fn(),
  moveSlot: jest.fn(),
  InboxError: class extends Error {
    readonly status: number;
    constructor(message: string, status: number) { super(message); this.status = status; }
  },
}));
let mockAccountId = 'customer';
jest.mock('../inbox/parts', () => ({
  ...jest.requireActual('../inbox/parts'),
  useInboxSession: () => ({ userId: mockAccountId, signedIn: true, pending: false, role: 'customer' }),
}));
jest.mock('../StorefrontSectionPhoto', () => ({ StorefrontSectionPhoto: () => null }));

const hoursAhead = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const source = {
  id: 'source', status: 'booked', revision: 4, startsAt: hoursAhead(24), endsAt: hoursAhead(25),
  staff: { id: 'advisor', name: 'Design Advisor', side: 'staff' },
  customer: { id: 'customer', name: 'Customer', side: 'customer' },
  you: 'customer', note: null, customerNote: null, conversationId: null, canJoin: false,
} satisfies Slot;
const option = { id: 'target', startsAt: hoursAhead(48), endsAt: hoursAhead(49), revision: 1 };
const updated = { ...option, startsAt: hoursAhead(60), endsAt: hoursAhead(61), revision: 2 };

beforeEach(() => {
  jest.clearAllMocks();
  mockAccountId = 'customer';
  jest.mocked(listMySlots).mockResolvedValue([source]);
  jest.mocked(listOpenSlots).mockResolvedValue([]);
});

it('requires explicit confirmation, then refreshes the new time after a conflict without cancelling the booking', async () => {
  jest.mocked(listMoveOptions).mockResolvedValueOnce([option]).mockResolvedValueOnce([updated]);
  jest.mocked(moveSlot).mockRejectedValueOnce(new InboxError('The time changed.', 409)).mockResolvedValueOnce({ ...source, ...updated, revision: 3 });
  await renderScreen(<ConsultationsScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Change time' }));
  const confirm = () => screen.getByRole('button', { name: 'Confirm new time' });
  const newTime = await screen.findByText(formatWhen(option.startsAt));
  expect(confirm()).toBeDisabled();
  await fireEvent.press(newTime);
  await fireEvent.press(confirm());
  expect(await screen.findByText('That time or your consultation changed. Check the refreshed times and try again.')).toBeOnTheScreen();
  await fireEvent.press(await screen.findByText(formatWhen(updated.startsAt)));
  await fireEvent.press(confirm());
  expect(await screen.findByText(/^Consultation moved to /)).toBeOnTheScreen();
  expect(moveSlot).toHaveBeenNthCalledWith(1, source, option);
  expect(moveSlot).toHaveBeenNthCalledWith(2, source, updated);
  expect(cancelSlot).not.toHaveBeenCalled();
  expect(screen.getAllByRole('button', { name: 'Change time' })).toHaveLength(1);
});


it('isolates loaded and late appointments when signed-in accounts change', async () => {
  let finishPrevious!: (slots: Slot[]) => void;
  const previous = new Promise<Slot[]>((resolve) => { finishPrevious = resolve; });
  const priorSlot = { ...source, note: 'First private appointment' };
  jest.mocked(listMySlots).mockResolvedValueOnce([priorSlot]).mockReturnValueOnce(previous).mockResolvedValueOnce([]);
  const view = await renderScreen(<ConsultationsScreen />);
  expect(await screen.findByText('First private appointment')).toBeOnTheScreen();

  mockAccountId = 'second-customer';
  await view.rerender(<ConsultationsScreen />);
  expect(screen.queryByText('First private appointment')).not.toBeOnTheScreen();

  mockAccountId = 'third-customer';
  await view.rerender(<ConsultationsScreen />);
  await act(async () => finishPrevious([{ ...source, note: 'Late private appointment' }]));
  expect(listMySlots).toHaveBeenCalledTimes(3);
  expect(screen.queryByText('Late private appointment')).not.toBeOnTheScreen();
});
