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
// The menu carries a ThemeToggle, which reads the system theme and follows <html data-theme>.
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.MutationObserver = dom.window.MutationObserver;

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
  const menuId = pill.getAttribute('aria-controls');
  assert.ok(el.querySelector(`[id="${menuId}"].ak-account-menu`), 'the pill controls its own menu');
  assert.equal(el.querySelector('.ak-account-first').textContent, 'Meron');
  assert.equal(pill.getAttribute('aria-label'), 'Signed in as Meron Tesfaye', 'a screen reader hears who is signed in');
  assert.equal(el.querySelectorAll('img.ak-account-photo[src="https://example.test/m.png"]').length, 2, 'the pill and the menu');
  const menu = el.querySelector('.ak-account-menu');
  assert.ok(menu.hasAttribute('hidden'));
  assert.equal(menu.querySelector('.ak-account-name').textContent, 'Meron Tesfaye');
  assert.equal(menu.querySelector('.ak-account-email').textContent, 'meron@example.test');
  assert.deepEqual([...menu.querySelectorAll('.ak-account-links a')].map((a) => [a.textContent, a.getAttribute('href')]), [
    ['Account', 'https://account.addisresearch.com/account'], ['Security', 'https://account.addisresearch.com/account/security'],
    ['Apps', 'https://account.addisresearch.com/account/apps'], ['Support', 'https://account.addisresearch.com/account/support'],
  ]);
  assert.equal(menu.querySelector('.ak-account-edit').getAttribute('href'), 'https://account.addisresearch.com/account#avatar');
  const out = menu.querySelector('form.ak-account-out');
  assert.equal(out.getAttribute('action'), '/auth/signout/');
  assert.equal(out.getAttribute('method'), 'post');
  assert.match(el.getAttribute('style'), /--ak-account-ring:conic-gradient\(#078930 0deg 120deg, var\(--ak-flag-yellow, #fcdd09\) 120deg 240deg, #da121a 240deg 360deg\)/, 'the addis flag by default');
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
  assert.ok(el.querySelector('.ak-account-menu + a.dash'), 'after the menu, so Tab from the open pill reaches the menu first');
  assert.equal(el.querySelector('.ak-account-signout').textContent, 'Se déconnecter');
});

test('fillAccount fills a pre-rendered control: names, email, both photos, and which half shows', () => {
  const el = html({ who: null });
  assert.equal(el.querySelector('.ak-account-pill').getAttribute('aria-label'), 'Your account');
  kit.fillAccount(el, MERON);
  assert.deepEqual({ ...el.dataset }, { account: 'signed-in', who: 'shown' });
  assert.equal(el.querySelector('.ak-account-pill').getAttribute('aria-label'), 'Signed in as Meron Tesfaye', 'filled in, the pill names who');
  assert.equal(el.querySelector('.ak-account-first').textContent, 'Meron');
  assert.equal(el.querySelector('.ak-account-name').textContent, 'Meron Tesfaye');
  assert.equal(el.querySelector('.ak-account-email').hidden, false);
  assert.deepEqual([...el.querySelectorAll('img.ak-account-photo')].map((i) => [i.getAttribute('src'), i.hidden]), [['https://example.test/m.png', false], ['https://example.test/m.png', false]]);
  assert.ok([...el.querySelectorAll('.ak-account-initial')].every((i) => i.hidden));
  kit.fillAccount(el, { name: 'Abebe', initial: 'A' });
  assert.ok([...el.querySelectorAll('img.ak-account-photo')].every((i) => i.hidden && !i.hasAttribute('src')), 'no photo: the initial');
  assert.deepEqual([...el.querySelectorAll('.ak-account-initial')].map((i) => [i.textContent, i.hidden]), [['A', false], ['A', false]]);
  assert.equal(el.querySelector('.ak-account-email').hidden, true, 'no email, no empty line');
  kit.fillAccount(el, null, false, '/auth/login/?returnTo=%2Fbrand%2F%3Fa%3D1');
  assert.equal(el.querySelector('a.ak-account-signin').getAttribute('href'), '/auth/login/?returnTo=%2Fbrand%2F%3Fa%3D1', '"Sign in" comes back to this exact page');
  kit.fillAccount(el, null, true);
  assert.deepEqual({ ...el.dataset }, { account: 'signed-in', who: 'none' }, 'signed in with no one to show: the bare Sign out');
  // A pre-rendered site puts its source text in an inline script: it must run on its own.
  const alone = new Function(`return (${kit.fillAccount.toString()})`)();
  const fresh = html({ who: null });
  alone(fresh, MERON);
  assert.equal(fresh.querySelector('.ak-account-first').textContent, 'Meron');
});

test('ring={null} writes no inline style, for a strict Content-Security-Policy', () => {
  assert.equal(html({ who: MERON, ring: null }).getAttribute('style'), null);
});

test('phoneSettings: a section inside the menu, under who is signed in, shown only at phone width', () => {
  const el = html({ who: MERON, phoneSettings: h('div', { className: 'theme-row' }, h('span', null, 'Appearance')) });
  const settings = el.querySelector('.ak-account-menu .ak-account-head + .ak-account-settings');
  assert.ok(settings && settings.querySelector('.theme-row'), 'right under the name and email, before the links');
  assert.equal(html({ who: MERON }).querySelector('.ak-account-settings'), null, 'nothing when the app gives none');
  const css = readFileSync(new URL('../dist/kit.css', import.meta.url), 'utf8');
  assert.match(css, /\.ak-account-settings \{ display: none; \}/);
  assert.match(css, /\.ak-account-settings > div \{ display: flex;/, 'rows are the app\'s <div>s, so a bare control keeps its own size');
  assert.match(css, /@media \(max-width: 480px\) \{\n  \.ak-account-settings \{ display: grid;/);
});

test('a control inside phoneSettings keeps the menu open when clicked or focused', async () => {
  const container = document.getElementById('root');
  const root = createRoot(container);
  await act(async () => root.render(h(kit.AccountMenu, { who: MERON, signInHref: '/', signOut: { action: '/o' }, phoneSettings: h('div', null, h('span', null, 'Appearance'), h('button', { type: 'button', className: 'inside' }, 'x')) })));
  await act(async () => { container.querySelector('.ak-account-pill').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  const inside = container.querySelector('.ak-account-settings .inside');
  await act(async () => { inside.dispatchEvent(new Event('pointerdown', { bubbles: true })); inside.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); inside.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  assert.equal(container.querySelector('.ak-account-menu').hidden, false);
  await act(async () => root.unmount());
});

test('two ThemeToggles on one page agree: flipping one updates the other\'s state for screen readers', async () => {
  globalThis.MutationObserver = dom.window.MutationObserver;
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const container = document.getElementById('root');
  const root = createRoot(container);
  await act(async () => root.render(h('div', null, h(kit.ThemeToggle), h(kit.ThemeToggle))));
  const [a, b] = container.querySelectorAll('.ak-theme-toggle');
  assert.equal(b.getAttribute('aria-pressed'), 'false');
  await act(async () => { a.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  assert.equal(b.getAttribute('aria-pressed'), 'true', 'the other toggle follows the page');
  assert.equal(b.getAttribute('aria-label'), 'Switch to light mode');
  await act(async () => root.unmount());
});

test('the theme switch sits in the menu right above Sign out, on phones only; theme={false} leaves it out', () => {
  const el = html({ who: MERON });
  const row = el.querySelector('.ak-account-menu .ak-account-theme');
  assert.ok(row, 'a theme row');
  assert.equal(row.nextElementSibling.className, 'ak-account-out', 'directly above Sign out');
  assert.equal(row.querySelector('span').textContent, 'Appearance');
  assert.ok(row.querySelector('button.ak-theme-toggle'));
  assert.equal(html({ who: MERON, theme: false }).querySelector('.ak-account-theme'), null);
  const css = readFileSync(new URL('../dist/kit.css', import.meta.url), 'utf8');
  assert.match(css, /\.ak-account-theme \{ display: none; \}/, 'hidden on wider screens');
  assert.match(css, /@media \(max-width: 480px\) \{[\s\S]*?\.ak-account-theme \{ display: flex;/, 'shown on phones');
});

test('the flag ring\'s yellow is a deeper gold in light themes and the flag\'s own in dark', () => {
  assert.match(kit.ADDIS_RING, /var\(--ak-flag-yellow, #fcdd09\)/);
  const css = readFileSync(new URL('../dist/kit.css', import.meta.url), 'utf8');
  assert.match(css, /:root \{[^}]*--ak-flag-yellow: #c99700/);
  assert.match(css, /:root\[data-theme="dark"\] \{[^}]*--ak-flag-yellow: #fcdd09/);
  assert.match(css, /:root:not\(\[data-theme="light"\]\) \{[^}]*--ak-flag-yellow: #fcdd09/);
});

test('primary: the app\'s main link right under who is signed in, before the links; none unless given', () => {
  const el = html({ who: MERON, primary: { label: 'Go to Dashboard', href: '/dashboard/' } });
  const a = el.querySelector('.ak-account-head + .ak-account-primary a');
  assert.deepEqual([a.textContent, a.getAttribute('href')], ['Go to Dashboard', '/dashboard/']);
  assert.ok(el.querySelector('.ak-account-primary + .ak-account-links'), 'set apart, before the account links');
  assert.equal(html({ who: MERON }).querySelector('.ak-account-primary'), null);
});

test('kit.css: the control sizes everything border-box, so a full-width row\'s hover stays inside the menu on any site', () => {
  const css = readFileSync(new URL('../dist/kit.css', import.meta.url), 'utf8');
  assert.match(css, /\.ak-account, \.ak-account \*, \.ak-account \*::before, \.ak-account \*::after \{ box-sizing: border-box; \}/);
  assert.match(css, /\.ak-account-primary a:hover \{ filter: brightness\(\.94\); \}/, 'hover darkens: the light text keeps its contrast');
});

test('two controls on one page each control their own menu', () => {
  const host = document.createElement('div');
  host.innerHTML = renderToString(h('div', null, h(kit.AccountMenu, { who: MERON, signInHref: '/', signOut: { action: '/o' } }), h(kit.AccountMenu, { who: MERON, signInHref: '/', signOut: { action: '/o' } })));
  const ids = [...host.querySelectorAll('.ak-account-pill')].map((b) => b.getAttribute('aria-controls'));
  assert.equal(new Set(ids).size, 2);
  for (const id of ids) assert.equal(host.querySelectorAll(`[id="${id}"]`).length, 1);
});

test('accountScript: the inline script fills the control before React, even with a bundler\'s __name in the source', () => {
  document.body.insertAdjacentHTML('beforeend', `<div id="pre">${renderToString(h(kit.AccountMenu, { who: null, id: 'pre-acct', signInHref: '/', signOut: { action: '/o' } }))}</div>`);
  const script = kit.accountScript('pre-acct', '({ signedIn: true, who: { name: "Meron Tesfaye", initial: "M" }, signInHref: "/in?here" })');
  // What Cloudflare's bundler does to the function's text: wraps it in __name(fn, "name").
  const bundled = script.replace(/\(function fillAccount/, '(__name(function fillAccount').replace(/\}\)\(r,s\.who/, '}, "fillAccount"))(r,s.who');
  assert.notEqual(bundled, script, 'the test really adds __name');
  new Function(bundled.replace('catch(e){}', 'catch(e){throw e}'))();
  const el = document.getElementById('pre-acct');
  assert.deepEqual({ ...el.dataset }, { account: 'signed-in', who: 'shown' });
  assert.equal(el.querySelector('.ak-account-first').textContent, 'Meron');
  assert.equal(el.querySelector('a.ak-account-signin').getAttribute('href'), '/in?here');
  document.getElementById('pre').remove();
});

test('read: a pre-rendered page\'s control fills itself on every mount (a client-side navigation, say)', async () => {
  const container = document.getElementById('root');
  const root = createRoot(container);
  const read = () => ({ signedIn: true, who: { name: 'Abebe Bikila', initial: 'A' } });
  await act(async () => root.render(h(kit.AccountMenu, { who: null, read, signInHref: '/', signOut: { action: '/o' } })));
  assert.equal(container.querySelector('.ak-account').dataset.account, 'signed-in');
  assert.equal(container.querySelector('.ak-account-first').textContent, 'Abebe');
  await act(async () => root.unmount());
});

test('the helpers are plain values a server component can call: no \'use client\' in their module', () => {
  const src = readFileSync(new URL('../dist/account/shared.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /^['"]use client['"]/m);
  assert.equal(kit.accountLinks('https://account.heyava.ca', { family: true }).length, 5);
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
  assert.match(css, /\.ak-account-links a:focus-visible, \.ak-account-signout:focus-visible \{[^}]*outline: 2px solid var\(--ak-accent\)/, 'keyboard focus is an outline (kit#27)');
  assert.doesNotMatch(css, /\.ak-account[^{]*focus-visible[^{]*\{[^}]*outline: none/, 'no account focus style takes the outline away');
  const phone = css.slice(css.indexOf('@media (max-width: 480px) {\n  .ak-account-settings'));
  assert.match(phone, /^@media \(max-width: 480px\) \{\n(?:  [^\n]*\n)*?  \.ak-account-first \{ display: none; \}\n  \.ak-account-pill \{[^}]*background: none; box-shadow: none/, 'on a phone the pill is just the photo');
  assert.match(phone, /\.ak-account-pill:hover, \.ak-account-pill\[aria-expanded="true"\] \{ box-shadow: none; \}/, 'no capsule ring on hover or while open either (it would beat the plain phone rule)');
});
