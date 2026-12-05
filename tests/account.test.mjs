// The account control as a user meets it: rendered on a server, then live in a DOM, clicked and keyed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div><a id="away" href="#">away</a></body></html>', { url: 'https://example.test/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event', 'FocusEvent']) {
  Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true, writable: true });
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = await import('react');
const { act } = React;
const { createRoot } = await import('react-dom/client');
const { renderToString } = await import('react-dom/server');
const kit = await import('../dist/index.js');
const h = React.createElement;

const MERON = { name: 'Meron Tesfaye', initial: 'M', email: 'meron@example.test', avatarUrl: 'https://example.test/m.png' };
const html = (props) => {
  const host = document.createElement('div');
  host.innerHTML = renderToString(h(kit.AccountMenu, { signInHref: '/auth/login/', signOut: { action: '/auth/signout/' }, id: 'acct', ...props }));
  return host.querySelector('.ak-account');
};

test('a visitor gets "Sign in"; the signed-in half is there but hidden by data-account', () => {
  const el = html({ who: null });
  assert.equal(el.dataset.account, 'signed-out');
  assert.equal(el.querySelector('a.ak-account-signin').getAttribute('href'), '/auth/login/');
  assert.equal(el.querySelector('a.ak-account-signin').textContent, 'Sign in');
  assert.ok(el.querySelector('.ak-account-pill'), 'both halves are rendered, for a pre-rendered page to switch');
});

test('signed in: the pill shows the first name and photo; the menu starts closed with the name, email, links and Sign out', () => {
  const el = html({ who: MERON });
  assert.deepEqual({ ...el.dataset }, { account: 'signed-in', who: 'shown' });
  const pill = el.querySelector('button.ak-account-pill');
  assert.equal(pill.getAttribute('aria-expanded'), 'false');
  assert.equal(pill.getAttribute('aria-controls'), 'acct-menu');
  assert.equal(el.querySelector('.ak-account-first').textContent, 'Meron');
  assert.equal(el.querySelectorAll('img.ak-account-photo[src="https://example.test/m.png"]').length, 2, 'the pill and the menu');
  const menu = el.querySelector('#acct-menu');
  assert.ok(menu.hasAttribute('hidden'));
  assert.equal(menu.querySelector('.ak-account-name').textContent, 'Meron Tesfaye');
  assert.equal(menu.querySelector('.ak-account-email').textContent, 'meron@example.test');
  assert.deepEqual([...menu.querySelectorAll('.ak-account-links a')].map((a) => [a.textContent, a.getAttribute('href')]), [
    ['Account', 'https://account.addis.gg/account'], ['Security', 'https://account.addis.gg/account/security'],
    ['Apps', 'https://account.addis.gg/account/apps'], ['Support', 'https://account.addis.gg/account/support'],
  ]);
  assert.equal(menu.querySelector('.ak-account-edit').getAttribute('href'), 'https://account.addis.gg/account#avatar');
  const out = menu.querySelector('form.ak-account-out');
  assert.equal(out.getAttribute('action'), '/auth/signout/');
  assert.equal(out.getAttribute('method'), 'post');
  assert.match(el.getAttribute('style'), /--ak-account-ring:conic-gradient\(#078930 0deg 120deg, #fcdd09 120deg 240deg, #da121a 240deg 360deg\)/, 'the addis flag by default');
});

test('an app sets its own links, picture page, ring, action and words', () => {
  const el = html({
    who: MERON, links: kit.accountLinks('https://account.heyava.ca', { family: true }), pictureHref: 'https://account.heyava.ca/account#avatar',
    ring: '#FFE14D', action: h('a', { className: 'dash', href: '/dashboard/' }, 'Dashboard'), labels: { signOut: 'Se déconnecter' },
  });
  assert.deepEqual([...el.querySelectorAll('.ak-account-links a')].map((a) => a.textContent), ['Account', 'Security', 'Apps', 'Family', 'Support']);
  assert.equal(el.querySelector('.ak-account-links a').getAttribute('href'), 'https://account.heyava.ca/account');
  assert.match(el.getAttribute('style'), /--ak-account-ring:#FFE14D/);
  assert.equal(el.querySelector('.ak-account-in > a.dash').textContent, 'Dashboard', 'the main action sits beside the pill');
  assert.equal(el.querySelector('.ak-account-signout').textContent, 'Se déconnecter');
});

test('fillAccount fills a pre-rendered control: names, email, both photos, and which half shows', () => {
  const el = html({ who: null });
  kit.fillAccount(el, MERON);
  assert.deepEqual({ ...el.dataset }, { account: 'signed-in', who: 'shown' });
  assert.equal(el.querySelector('.ak-account-first').textContent, 'Meron');
  assert.equal(el.querySelector('.ak-account-name').textContent, 'Meron Tesfaye');
  assert.equal(el.querySelector('.ak-account-email').hidden, false);
  assert.deepEqual([...el.querySelectorAll('img.ak-account-photo')].map((i) => [i.getAttribute('src'), i.hidden]), [['https://example.test/m.png', false], ['https://example.test/m.png', false]]);
  assert.ok([...el.querySelectorAll('.ak-account-initial')].every((i) => i.hidden));
  kit.fillAccount(el, { name: 'Abebe', initial: 'A' });
  assert.ok([...el.querySelectorAll('img.ak-account-photo')].every((i) => i.hidden && !i.hasAttribute('src')), 'no photo: the initial');
  assert.deepEqual([...el.querySelectorAll('.ak-account-initial')].map((i) => [i.textContent, i.hidden]), [['A', false], ['A', false]]);
  assert.equal(el.querySelector('.ak-account-email').hidden, true, 'no email, no empty line');
  kit.fillAccount(el, null, true);
  assert.deepEqual({ ...el.dataset }, { account: 'signed-in', who: 'none' }, 'signed in with no one to show: the bare Sign out');
  // A pre-rendered site puts its source text in an inline script: it must run on its own.
  const alone = new Function(`return (${kit.fillAccount.toString()})`)();
  const fresh = html({ who: null });
  alone(fresh, MERON);
  assert.equal(fresh.querySelector('.ak-account-first').textContent, 'Meron');
});

test('the menu opens from the pill and closes on Escape (focus back on the pill), a click outside, and focus leaving', async () => {
  const container = document.getElementById('root');
  const root = createRoot(container);
  let signedOut = 0;
  await act(async () => root.render(h(kit.AccountMenu, { who: MERON, signInHref: '/in', signOut: { onSelect: () => { signedOut++; } } })));
  const pill = container.querySelector('.ak-account-pill');
  const menu = () => container.querySelector('.ak-account-menu');
  const click = (el) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await click(pill);
  assert.equal(menu().hidden, false);
  assert.equal(pill.getAttribute('aria-expanded'), 'true');
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  assert.equal(menu().hidden, true);
  assert.equal(document.activeElement, pill);
  await click(pill);
  await act(async () => { document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); });
  assert.equal(menu().hidden, true, 'a click outside closes it');
  await click(pill);
  await act(async () => { document.getElementById('away').dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  assert.equal(menu().hidden, true, 'focus leaving closes it');
  // A desktop app signs out with a callback, and the menu closes.
  await click(pill);
  await click(container.querySelector('.ak-account-out .ak-account-signout'));
  assert.equal(signedOut, 1);
  assert.equal(menu().hidden, true);
  await act(async () => root.unmount());
});

test('kit.css: the bare Sign out shows only signed in with no one to show; the ring comes from the app', () => {
  const css = readFileSync(new URL('../dist/kit.css', import.meta.url), 'utf8');
  assert.match(css, /\.ak-account:not\(\[data-account="signed-in"\]\[data-who="none"\]\) > \.ak-account-bare/);
  assert.match(css, /background: var\(--ak-account-ring, var\(--ak-accent\)\)/);
});
