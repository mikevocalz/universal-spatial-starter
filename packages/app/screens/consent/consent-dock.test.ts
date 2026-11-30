// The web consent prompt ships in a lazy chunk that must share no module
// with the shell, so the dock id and the privacy path are repeated as
// literals there (apps/web/app/consent-docked.tsx, consent-prompt.tsx). This
// keeps the copies honest.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { entryPath } from '../../navigation/registry.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the web prompt docks into the id WebShell renders', () => {
  const shell = read('../shell/WebShell.tsx');
  const docked = read('../../../../apps/web/app/consent-docked.tsx');
  const id = /CONSENT_DOCK_ID = '([^']+)'/.exec(docked)?.[1];
  assert.equal(id, 'consent-dock');
  assert.match(shell, /ref=\{markConsentDock\}/);
  const marker = /READY_ATTRIBUTE = '([^']+)'/.exec(docked)?.[1];
  assert.equal(marker, 'data-consent-dock-ready');
  assert.ok(shell.includes(marker));
  assert.match(shell, new RegExp(`<View id="${id}"`));
});

test("the web prompt's privacy link is the registry's path", () => {
  const prompt = read('../../../../apps/web/app/consent-prompt.tsx');
  assert.equal(/PRIVACY_PATH = '([^']+)'/.exec(prompt)?.[1], entryPath('account-privacy'));
});
