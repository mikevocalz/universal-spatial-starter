/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import { posCopy as copy } from '../pos/copy';
import { usePosSession } from '../pos/session-store';
import { SignInPanel } from '../pos/SignInPanel';
import { renderScreen } from './render';

// Jest has no Expo native text view. Keep the real Kit TextField chrome and
// field props, but give its host input an editable React Native test surface.
jest.mock('../../../ui/html/native-input.native', () => {
  const { createElement } = jest.requireActual('react');
  const { TextInput } = jest.requireActual('react-native');
  return {
    NativeInput: (props: Record<string, unknown>) =>
      createElement(TextInput, { ...props, accessibilityLabel: props['aria-label'] }),
  };
});

jest.mock('../pos/session-store', () => {
  const { create } = jest.requireActual('zustand');
  return { usePosSession: create(() => ({ problem: null, signIn: jest.fn() })) };
});

const baseUrl = 'https://pos.example.test';
const signIn = jest.mocked(usePosSession.getState().signIn);
const fields = () => ({
  email: screen.getByLabelText(copy.signIn.email),
  password: screen.getByLabelText(copy.signIn.password),
  button: screen.getByRole('button', { name: copy.signIn.submit }),
});

beforeEach(() => {
  signIn.mockReset();
  usePosSession.setState({ problem: null });
});

it('uses a secure Kit field and keeps blank credentials off the wire', async () => {
  await renderScreen(<SignInPanel baseUrl={baseUrl} />);
  const { email, password, button } = fields();
  expect(password.props.secureTextEntry).toBe(true);
  await act(async () => {
    fireEvent.changeText(email, '   ');
    fireEvent.press(button);
  });
  expect(screen.getByText(copy.signIn.emailRequired)).toBeOnTheScreen();
  expect(screen.getByText(copy.signIn.passwordRequired)).toBeOnTheScreen();
  expect(signIn).not.toHaveBeenCalled();
});

it('submits only once across button and keyboard, then clears the password on success', async () => {
  let resolve: (success: boolean) => void = () => {};
  signIn.mockImplementation(() => new Promise<boolean>(done => { resolve = done; }));
  await renderScreen(<SignInPanel baseUrl={baseUrl} />);
  await act(async () => {
    await fireEvent.changeText(fields().email, ' example@office.test ');
    await fireEvent.changeText(fields().password, ' sample-test-password ');
  });
  await act(async () => {
    const { password, button } = fields();
    // Keep both handlers from the same render to simulate an immediate keyboard event.
    const sendFromKeyboard = password.props.onSubmitEditing;
    fireEvent.press(button);
    sendFromKeyboard();
  });
  expect(signIn).toHaveBeenCalledTimes(1);
  expect(signIn).toHaveBeenCalledWith(baseUrl, 'example@office.test', ' sample-test-password ');
  await act(async () => { resolve(true); });
  expect(fields().password.props.value).toBe('');
});

it('keeps staff error copy and allows retry after a failed request', async () => {
  signIn
    .mockImplementationOnce(async () => {
      usePosSession.setState({ problem: 'bad_credentials' });
      return false;
    })
    .mockResolvedValueOnce(true);
  await renderScreen(<SignInPanel baseUrl={baseUrl} />);
  await act(async () => {
    await fireEvent.changeText(fields().email, 'example@office.test');
    await fireEvent.changeText(fields().password, 'synthetic-test-password');
  });
  await act(async () => { fireEvent(fields().password, 'submitEditing'); });
  expect(screen.getByText(copy.signIn.badCredentials)).toBeOnTheScreen();
  await act(async () => { fireEvent.press(fields().button); });
  expect(signIn).toHaveBeenCalledTimes(2);
});
