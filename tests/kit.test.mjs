// The kit as a user meets it: a real React tree in a DOM, driven by keys and clicks.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://example.test/docs/' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event']) {
  Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true, writable: true });
}
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
dom.window.matchMedia = globalThis.matchMedia;
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = await import('react');
const { act } = React;
const { createRoot } = await import('react-dom/client');
const { renderToString } = await import('react-dom/server');
const kit = await import('../dist/index.js');
const h = React.createElement;

const groups = [
  { id: 'docs', label: 'docs', items: [
    { id: 'start', title: 'Start an app', href: '/docs/start/' },
    { id: 'database', title: 'The database', href: '/docs/database/', keywords: 'schema postgres' },
  ] },
  { id: 'menu', label: 'menu', items: [{ id: 'github', title: 'GitHub', href: 'https://github.com/x' }] },
  { id: 'matches', label: 'Matches', searchOnly: true, items: [{ id: 'filters', title: 'Filters', href: '/docs/database/#filters' }] },
];

function mount(extra = {}) {
  const went = [];
  const container = document.getElementById('root');
  const root = createRoot(container);
  act(() => {
    root.render(h(kit.Header, { brand: { name: 'simien' }, groups, pathname: '/docs/', navigate: (href) => went.push(href), ...extra }));
  });
  return { went, root, container };
}

const key = (k, opts = {}) => act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts })); });
const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));

test('⌘M opens the menu with every group but the search-only one, numbered', async () => {
  const { root } = mount();
  assert.equal(document.getElementById('ak-menu'), null);
  key('m', { metaKey: true });
  await flush();
  const menu = document.getElementById('ak-menu');
  assert.ok(menu, 'the menu opened');
  assert.deepEqual([...menu.querySelectorAll('.ak-group-label')].map((n) => n.textContent), ['docs', 'menu']);
  assert.deepEqual([...menu.querySelectorAll('.ak-key-num')].map((n) => n.textContent), ['1', '2', '3']);
  key('Escape');
  await flush();
  assert.equal(document.getElementById('ak-menu'), null, 'Esc closes it');
  act(() => root.unmount());
});

test('typing searches, the search-only group joins, Enter opens the highlighted match', async () => {
  const { went, root } = mount();
  key('/');
  await flush();
  const input = document.querySelector('.ak-search input');
  assert.ok(input);
  // As a browser types into the focused box: the value, then an input event.
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => {
    setValue.call(input, 'filt');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flush();
  const titles = [...document.querySelectorAll('#ak-menu .ak-tile, #ak-menu .ak-row')].map((n) => n.textContent);
  assert.deepEqual(titles.map((t) => t.replace(/\d$/, '')), ['Filters'], 'only the match is left');
  key('Enter');
  await flush();
  assert.deepEqual(went, ['/docs/database/#filters']);
  assert.equal(document.getElementById('ak-menu'), null, 'and the menu closed');
  act(() => root.unmount());
});

test('arrows move through items in order; a number opens its tile', async () => {
  const { went, root } = mount();
  key('m', { ctrlKey: true });
  await flush();
  key('ArrowDown');
  key('ArrowDown');
  await flush();
  assert.equal(document.querySelector('#ak-menu .is-active')?.id, 'ak-item-database');
  key('3');
  await flush();
  assert.deepEqual(went, ['https://github.com/x']);
  act(() => root.unmount());
});

test('a HeaderButton opens its own popover, one at a time with the menu', async () => {
  const { root } = mount({
    end: h(kit.HeaderButton, { name: 'account', label: 'Account', icon: h(kit.PersonIcon) }, h('p', null, 'Signed in')),
  });
  const button = document.querySelector('[aria-label="Account"]');
  act(() => button.click());
  await flush();
  assert.equal(document.querySelector('.ak-popover')?.textContent, 'Signed in');
  key('m', { metaKey: true });
  await flush();
  assert.equal(document.querySelector('.ak-popover'), null, 'the menu replaced it');
  assert.ok(document.getElementById('ak-menu'));
  act(() => root.unmount());
});

test('? shows the shortcuts; renderItem draws items the app’s way', async () => {
  const { root } = mount({ renderItem: (item) => (item.id === 'github' ? h('em', null, 'GH') : undefined) });
  key('?');
  await flush();
  assert.ok(document.querySelector('.ak-help'));
  key('Escape');
  key('m', { metaKey: true });
  await flush();
  assert.equal(document.querySelector('#ak-item-github em')?.textContent, 'GH');
  assert.ok(document.querySelector('#ak-item-start .ak-favicon'), 'the others keep the kit’s look');
  act(() => root.unmount());
});

test('the footer: Addis once on the left; advisories · incidents · terms · privacy · theme switch on the right', () => {
  const html = renderToString(h(kit.Footer, { year: 2026 }));
  assert.match(html, /© <!-- -->2026<!-- --> <!-- -->Addis</);
  assert.match(html, /href="https:\/\/addisresearch\.com"/);
  assert.equal(html.match(/©/g).length, 1, 'one copyright line');
  const end = html.slice(html.indexOf('class="ak-foot-end"'));
  const links = [...end.matchAll(/<a(?: class="([^"]+)")? href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[3], m[2], m[1] ?? '']);
  assert.deepEqual(links, [
    ['advisories', 'https://advisories.addisresearch.com', ''],
    ['incidents', 'https://incidents.addisresearch.com', ''],
    ['terms', 'https://addisresearch.com/terms/', 'ak-foot-wide'],
    ['privacy', 'https://addisresearch.com/privacy/', 'ak-foot-wide'],
    ['legal', 'https://addisresearch.com/legal/', 'ak-foot-narrow'],
  ]);
  assert.ok(end.indexOf('legal') < end.indexOf('ak-theme'), 'the theme switch comes last');
  assert.deepEqual(
    [kit.ADVISORIES_HREF, kit.INCIDENTS_HREF, kit.TERMS_HREF, kit.PRIVACY_HREF, kit.LEGAL_HREF],
    ['https://advisories.addisresearch.com', 'https://incidents.addisresearch.com', 'https://addisresearch.com/terms/', 'https://addisresearch.com/privacy/', 'https://addisresearch.com/legal/'],
  );
});

test('the footer on a phone: terms and privacy fold into one "legal" link (Sami, 28 Nov); a site\'s own switch sits just before the theme switch', () => {
  const css = readFileSync(new URL('../dist/kit.css', import.meta.url), 'utf8');
  assert.match(css, /\.ak-foot-end \.ak-foot-narrow \{ display: none; \}/, 'legal hidden on a wide screen');
  const phone = css.slice(css.indexOf('.ak-foot-end .ak-foot-narrow { display: none; }'));
  assert.match(phone, /^[^]*?@media \(max-width: 600px\) \{\s*\.ak-foot-end \.ak-foot-wide \{ display: none; \}\s*\.ak-foot-end \.ak-foot-narrow \{ display: inline; \}/, 'on a phone: legal shown, terms and privacy hidden');
  const html = renderToString(h(kit.Footer, { year: 2026, extra: h('button', { className: 'ak-theme-toggle mine' }, 'x') }));
  const end = html.slice(html.indexOf('class="ak-foot-end"'));
  assert.ok(end.indexOf('legal') < end.indexOf('mine') && end.indexOf('mine') < end.indexOf('aria-label="Switch'), 'legal, the site\'s switch, then the theme switch');
});

test('typing with the menu open, outside the search box, starts a search on the first match', async () => {
  const { went, root } = mount();
  key('m', { metaKey: true });
  await flush();
  key('u');
  await flush();
  assert.equal(document.querySelector('.ak-search input').value, 'u');
  key('Enter');
  await flush();
  assert.deepEqual(went, ['https://github.com/x'], 'Enter opens the first match');
  act(() => root.unmount());
});

test('kit.css: rectangular surfaces use progressive squircles with scaled radii; circles and pills stay round', () => {
  const css = readFileSync(new URL('../dist/kit.css', import.meta.url), 'utf8');
  const start = css.indexOf('@supports (corner-shape: squircle)');
  assert.ok(start >= 0, 'kit.css has an @supports (corner-shape: squircle) block');
  const block = css.slice(start);
  for (const sel of [
    '.ak-menu', '.ak-popover', '.ak-help', '.ak-account-menu', '.ak-tile',
    '.ak-license-text', '.ak-search', '.ak-account-primary a',
    '.ak-account-links a', '.ak-account-signout', '.ak-row',
    '.ak-launcher img', '.ak-theme-toggle', '.ak-help kbd',
  ]) {
    assert.ok(block.includes(sel), `${sel} adopts corner-shape: squircle`);
  }
  assert.match(block, /\.ak-menu, \.ak-popover, \.ak-help \{ corner-shape: squircle; border-radius: 24px; \}/);
  assert.match(block, /\.ak-account-menu \{ corner-shape: squircle; border-radius: 20px; \}/);
  for (const keepRound of [
    '.ak-profile-btn', '.ak-icon-btn', '.ak-badge', '.ak-owner-mark',
    '.ak-pill', '.ak-account-signin', '.ak-account-pill', '.ak-account-ring', '.ak-account-edit',
  ]) {
    assert.ok(!block.includes(keepRound), `${keepRound} stays circular or a full pill`);
  }
});
