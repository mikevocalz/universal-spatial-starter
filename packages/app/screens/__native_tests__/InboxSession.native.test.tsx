/// <reference types="jest" />
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { fetchMyRole } from '../../inbox/api';
import type { Role } from '../../inbox/types';
import { useInboxSession } from '../inbox/parts';

let mockUserId: string | null = 'advisor';
jest.mock('../../account/auth-client', () => ({
  auth: () => ({
    useSession: () => ({ user: mockUserId === null ? null : { id: mockUserId }, isPending: false }),
  }),
}));
jest.mock('../../inbox/api', () => ({ fetchMyRole: jest.fn() }));

it('never exposes another account’s role, including after an old request finishes', async () => {
  let resolvePrevious!: (role: Role) => void;
  const previous = new Promise<Role>((resolve) => { resolvePrevious = resolve; });
  jest.mocked(fetchMyRole).mockResolvedValueOnce('admin').mockReturnValueOnce(previous).mockResolvedValueOnce('customer');

  const { result, rerender } = await renderHook(useInboxSession);
  await waitFor(() => expect(result.current.role).toBe('admin'));

  mockUserId = 'other-advisor';
  await rerender({});
  expect(result.current).toMatchObject({ userId: 'other-advisor', signedIn: true, role: undefined });

  mockUserId = 'customer';
  await rerender({});
  await waitFor(() => expect(result.current.role).toBe('customer'));
  await act(async () => resolvePrevious('admin'));
  expect(result.current).toMatchObject({ userId: 'customer', signedIn: true, role: 'customer' });

  mockUserId = null;
  await rerender({});
  expect(result.current).toMatchObject({ userId: undefined, signedIn: false, role: undefined });
});
