import { authErrorMessage, fieldCopy, signInCopy, signUpCopy } from './account.ts';
import type { WebLanguage } from './web-language.ts';

type Strings<T> = T extends (...args: infer A) => string ? (...args: A) => string
  : T extends string ? string : { [K in keyof T]: Strings<T[K]> };

const spanishSignIn = {
  title: 'Iniciar sesión',
  heading: 'Inicia sesión con tu correo',
  emailLabel: 'Correo electrónico',
  passwordLabel: 'Contraseña',
  submit: 'Iniciar sesión',
  submitting: 'Iniciando sesión',
  forgot: '¿Olvidaste tu contraseña?',
  noAccount: '¿Todavía no tienes cuenta?',
  createAccount: 'Crea una',
  otherWays: 'Otras formas de iniciar sesión',
} satisfies Strings<typeof signInCopy>;

export function signInLanguageCopy(language: WebLanguage): Strings<typeof signInCopy> {
  return language === 'es' ? spanishSignIn : signInCopy;
}

export function localizedSignInError(error: { readonly status: number; readonly code: string }, language: WebLanguage): string {
  if (language === 'en') return authErrorMessage(error);
  if (error.status === 429) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.';
  if (error.code === 'NETWORK') return 'No pudimos conectarnos con ATELIER. Revisa tu conexión y vuelve a intentarlo.';
  return 'No se pudo iniciar sesión. Revisa tu correo y contraseña e inténtalo de nuevo.';
}

const spanishSignUp = {
  title: 'Crear una cuenta',
  heading: 'Tus datos',
  body: 'Te enviaremos un enlace para confirmar tu correo electrónico.',
  nameLabel: 'Tu nombre',
  nameHint: 'Así nos dirigiremos a ti en tus pedidos y en la sala de exposición.',
  emailLabel: 'Correo electrónico',
  passwordLabel: 'Contraseña',
  passwordHint: (min: number) => `Al menos ${min} caracteres. Una frase corta funciona bien.`,
  submit: 'Crear cuenta',
  submitting: 'Creando tu cuenta',
  haveAccount: '¿Ya tienes una cuenta?',
  signIn: 'Iniciar sesión',
} satisfies Strings<typeof signUpCopy>;

const spanishFields = {
  emailRequired: 'Ingresa tu correo electrónico.',
  emailShape: 'Revisa que el correo incluya el símbolo @ y lo que va después.',
  passwordRequired: 'Ingresa tu contraseña.',
  passwordShort: (min: number) => `Usa al menos ${min} caracteres.`,
  passwordLong: 'Usa como máximo 128 caracteres.',
  nameRequired: 'Ingresa tu nombre.',
} satisfies Strings<typeof fieldCopy>;

const phoneEnglish = {
  label: 'Phone number (optional)',
  signUpHint: 'Private to your profile. Use + and the country code outside the U.S. and Canada.',
  profileHint: 'Private to your profile. Adding a number doesn’t sign you up for texts. Clear it to remove it.',
  invalid: 'Enter a 10-digit U.S. or Canadian number, or use + with an international country code.',
  save: 'Save phone number',
  saved: 'Phone number saved.',
  removed: 'Phone number removed.',
  loadError: 'Couldn’t load your phone number. Reload Profile to try again.',
  saveError: 'Couldn’t save your phone number. Try again.',
};

const phoneSpanish = {
  label: 'Número de teléfono (opcional)',
  signUpHint: 'Solo se guarda en tu perfil. Fuera de EE. UU. y Canadá, usa + y el código del país.',
  profileHint: 'Tu número es privado. Guardarlo no te suscribe a mensajes de texto. Borra el número del campo para eliminarlo.',
  invalid: 'Ingresa un número de 10 dígitos de EE. UU. o Canadá, o usa + y el código internacional del país.',
  save: 'Guardar número de teléfono',
  saved: 'Número de teléfono guardado.',
  removed: 'Número de teléfono eliminado.',
  loadError: 'No se pudo cargar tu número de teléfono. Vuelve a cargar el perfil para intentarlo de nuevo.',
  saveError: 'No se pudo guardar tu número de teléfono. Vuelve a intentarlo.',
} satisfies typeof phoneEnglish;

export function signupLanguageCopy(language: WebLanguage): Strings<typeof signUpCopy> {
  return language === 'es' ? spanishSignUp : signUpCopy;
}

export function signupFieldCopy(language: WebLanguage): Strings<typeof fieldCopy> {
  return language === 'es' ? spanishFields : fieldCopy;
}

export function profilePhoneCopy(language: WebLanguage) {
  return language === 'es' ? phoneSpanish : phoneEnglish;
}

const spanishAuthErrors: Readonly<Record<string, string>> = {
  USER_ALREADY_EXISTS: 'Ya existe una cuenta con ese correo. Inicia sesión o restablece tu contraseña.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ya existe una cuenta con ese correo. Inicia sesión o restablece tu contraseña.',
  PASSWORD_TOO_SHORT: 'La contraseña es demasiado corta.',
  PASSWORD_TOO_LONG: 'La contraseña es demasiado larga.',
  TOO_MANY_REQUESTS: 'Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.',
  NETWORK: 'No pudimos conectarnos con ATELIER. Revisa tu conexión y vuelve a intentarlo.',
};

export function signupAuthError(error: { readonly status: number; readonly code: string }, language: WebLanguage): string {
  if (error.code === 'INVALID_PROFILE_PHONE') return profilePhoneCopy(language).invalid;
  if (language === 'en') return authErrorMessage(error);
  const key = error.status === 429 ? 'TOO_MANY_REQUESTS' : error.code;
  return Object.hasOwn(spanishAuthErrors, key) ? spanishAuthErrors[key]! : 'No pudimos crear la cuenta. Vuelve a intentarlo en un momento.';
}
