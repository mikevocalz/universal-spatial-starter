import { posCopy as copy } from './copy';
import type { SignInProblem } from './session-store';

export const signInProblemCopy: Readonly<Record<SignInProblem, string>> = {
  bad_credentials: copy.signIn.badCredentials,
  network: copy.signIn.network,
  unknown: copy.signIn.unknown,
  session_ended: copy.signIn.sessionEnded,
};
