import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atelierAdminHref } from './destination.ts';

test('the only eligible external destination is the explicitly configured Atelier admin', () => {
  for (const url of ['https://admin.atelier.com', 'https://admin.atelier.com/admin/']) {
    assert.equal(atelierAdminHref(url), 'https://admin.atelier.com/admin');
  }
  assert.equal(atelierAdminHref('https://atelier-admin-psi.vercel.app/admin'), 'https://atelier-admin-psi.vercel.app/admin');
  for (const url of ['https://another-admin.vercel.app', 'https://atelier-admin-psi.vercel.app.other.example', undefined, 'http://admin.atelier.com', 'https://admin.atelier.com.evil.example',
    'https://someone@admin.atelier.com/admin', 'https://admin.atelier.com/admin?token=synthetic',
    'https://admin.atelier.com/#unsafe', 'https://admin.atelier.com:8443/admin',
    'https://admin.atelier.com/api']) {
    assert.equal(atelierAdminHref(url), null);
  }
});
