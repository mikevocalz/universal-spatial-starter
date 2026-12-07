import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLanguagePreference, resolveWebLanguage } from './web-language.ts';
import { englishNavigation } from './web-navigation.ts';
import { spanishNavigation } from './web-navigation-spanish.ts';

test('a stored override has priority over the browser preference', () => {
  assert.equal(resolveWebLanguage('en', ['es-MX']), 'en');
  assert.equal(resolveWebLanguage('es', ['en-US']), 'es');
});

test('automatic mode uses the first supported language, including regional variants', () => {
  assert.equal(resolveWebLanguage('auto', ['fr-CA', 'es-419', 'en-US']), 'es');
  assert.equal(resolveWebLanguage(null, ['en-GB', 'es-ES']), 'en');
  assert.equal(resolveWebLanguage('invalid', ['es-mx']), 'es');
  assert.equal(readLanguagePreference(null), 'auto');
});

test('English is safe when browser language is missing, invalid or unsupported', () => {
  assert.equal(resolveWebLanguage(null), 'en');
  assert.equal(resolveWebLanguage(null, ['bogus _ locale', 'pt-BR']), 'en');
  assert.equal(resolveWebLanguage(null, ['bogus _ locale', 'es-ES']), 'es');
});

test('every public account, store and help entry has a Spanish label', () => {
  for (const id of ['shop', 'showroom', 'spaces', 'journal', 'consultations', 'search', 'wishlist', 'account', 'bag', 'inbox', 'orders', 'order-tracking', 'returns', 'account-privacy', 'account-membership-plans']) {
    assert.notEqual(spanishNavigation.entryLabel(id, '[test missing]'), '[test missing]', id);
  }
  assert.equal(englishNavigation.entryLabel('account', 'Account'), 'Account');
  assert.equal(spanishNavigation.entryLabel('account', 'Account'), 'Cuenta');
  assert.equal(spanishNavigation.entryLabel('future-destination', 'Future'), 'Future');
  assert.equal(spanishNavigation.footerGroup('Customer services'), 'Atención al cliente');
  assert.equal(spanishNavigation.copy.bagMany(2), 'Bolsa de compras, 2 artículos');
});
