import assert from 'node:assert/strict';
import test from 'node:test';
import { signUpCopy, authErrorMessage } from './account.ts';
import { localizedSignInError, signInLanguageCopy, profilePhoneCopy, signupAuthError, signupFieldCopy, signupLanguageCopy } from './account-localized.ts';

test('signup text retains the English default and covers each field in Spanish', () => {
  assert.equal(signupLanguageCopy('en'), signUpCopy);
  assert.deepEqual(Object.keys(signupLanguageCopy('es')), Object.keys(signUpCopy));
  assert.match(signupLanguageCopy('es').passwordHint(12), /12 caracteres/);
  assert.match(signupFieldCopy('es').emailRequired, /correo electrónico/);
});

test('saved profile phone is described separately from text consent in both languages', () => {
  assert.match(profilePhoneCopy('en').profileHint, /doesn’t sign you up for texts/);
  assert.match(profilePhoneCopy('es').profileHint, /no te suscribe a mensajes de texto/);
  assert.match(signupAuthError({ status: 400, code: 'INVALID_PROFILE_PHONE' }, 'es'), /código internacional/);
  const rate = { status: 429, code: 'INVALID_TOKEN' };
  assert.equal(signupAuthError(rate, 'en'), authErrorMessage(rate));
  assert.match(signupAuthError(rate, 'es'), /un minuto/);
  assert.match(signupAuthError({ status: 500, code: 'constructor' }, 'es'), /No pudimos/);
});

test('Spanish sign-in has a generic invalid-credentials error without account disclosure', () => {
  assert.equal(signInLanguageCopy('en').title, 'Sign in');
  assert.equal(signInLanguageCopy('es').submit, 'Iniciar sesión');
  assert.equal(
    localizedSignInError({ code: 'USER_NOT_FOUND', status: 401 }, 'es'),
    localizedSignInError({ code: 'INVALID_PASSWORD', status: 401 }, 'es'),
  );
});
