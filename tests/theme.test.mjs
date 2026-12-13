// Theme helpers: server-safe cookie parsing, ThemeScript / themeBoot, and client useTheme reactivity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';

const React = await import('react');
const { act, createElement: h } = React;
const { createRoot } = await import('react-dom/client');
const { renderToStaticMarkup, renderToString } = await import('react-dom/server');

const kit = await import('../dist/index.js');
const themeClient = await import('../dist/theme/index.js');
const themeServer = await import('../dist/theme/server.js');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function createMediaMock(initialDark = false) {
  let matches = initialDark;
  const listeners = new Set();
  const list = {
    get matches() { return matches; },
    media: '(prefers-color-scheme: dark)',
    addEventListener(type, fn) { if (type === 'change') listeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'change') listeners.delete(fn); },
  };
  return {
    matchMedia: () => list,
    change(nextDark) {
      matches = nextDark;
      for (const fn of [...listeners]) fn({ matches: nextDark, media: list.media });
    },
    listenerCount() { return listeners.size; },
  };
}

function installDom({ url = 'https://example.test/', cookie = '', dataTheme = null, systemDark = false } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url });
  if (cookie) dom.window.document.cookie = cookie;
  if (dataTheme !== null) dom.window.document.documentElement.setAttribute('data-theme', dataTheme);
  const media = createMediaMock(systemDark);

  const saved = new Map();
  const bind = (name, value) => {
    saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  };
  for (const name of ['window', 'document', 'location', 'navigator', 'HTMLElement', 'Node', 'MouseEvent', 'Event', 'MutationObserver']) {
    bind(name, dom.window[name]);
  }
  bind('matchMedia', media.matchMedia);
  dom.window.matchMedia = media.matchMedia;

  const container = dom.window.document.getElementById('root');
  const cleanup = () => {
    for (const [name, desc] of saved.entries()) {
      if (desc) Object.defineProperty(globalThis, name, desc);
      else delete globalThis[name];
    }
    dom.window.close();
  };
  return { dom, media, container, cleanup };
}

test('themeFromCookie validates only "light" and "dark"', () => {
  assert.equal(themeServer.themeFromCookie('light'), 'light');
  assert.equal(themeServer.themeFromCookie('dark'), 'dark');
  assert.equal(kit.themeFromCookie('light'), 'light');
  assert.equal(kit.themeFromCookie('dark'), 'dark');
  for (const bad of [null, undefined, '', 'system', 'DARK', 'Light', ' light ', 'light; Path=/', 'auto']) {
    assert.equal(themeServer.themeFromCookie(bad), null, `rejects ${JSON.stringify(bad)}`);
  }
});

test('server-module purity: theme/server and theme/shared have no "use client" directive and no client imports', () => {
  const serverSrc = readFileSync(new URL('../dist/theme/server.js', import.meta.url), 'utf8');
  const sharedSrc = readFileSync(new URL('../dist/theme/shared.js', import.meta.url), 'utf8');
  const clientSrc = readFileSync(new URL('../dist/theme/index.js', import.meta.url), 'utf8');
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

  assert.doesNotMatch(serverSrc, /^['"]use client['"]/m, 'dist/theme/server.js has no use client');
  assert.doesNotMatch(sharedSrc, /^['"]use client['"]/m, 'dist/theme/shared.js has no use client');
  assert.doesNotMatch(serverSrc, /['"]\.\/index\.js['"]/, 'theme/server does not import theme/index');
  assert.doesNotMatch(serverSrc, /use(State|Effect|Callback)/, 'theme/server uses no React hooks');
  assert.match(clientSrc, /^['"]use client['"];/m, 'dist/theme/index.js is a client module');

  assert.equal(pkg.exports['./theme'].default, './dist/theme/index.js');
  assert.equal(pkg.exports['./theme/server'].default, './dist/theme/server.js');
  assert.equal(kit.ThemeScript, themeServer.ThemeScript);
  assert.equal(kit.themeFromCookie, themeServer.themeFromCookie);
  assert.equal(kit.themeBoot, themeServer.themeBoot);
  assert.equal(kit.useTheme, themeClient.useTheme);
  assert.equal(kit.ThemeToggle, themeClient.ThemeToggle);
});

test('ThemeScript renders an inline script with themeBoot, with and without nonce', () => {
  const withoutNonce = renderToStaticMarkup(h(themeServer.ThemeScript));
  assert.equal(withoutNonce, `<script>${themeServer.themeBoot}</script>`);
  assert.equal(themeServer.ThemeScript().props.dangerouslySetInnerHTML.__html, themeServer.themeBoot);

  const withNonce = renderToStaticMarkup(h(themeServer.ThemeScript, { nonce: 'csp-nonce-123' }));
  assert.equal(withNonce, `<script nonce="csp-nonce-123">${themeServer.themeBoot}</script>`);
});

test('themeBoot sets both <html data-theme> and style.colorScheme from cookie or system preference', () => {
  const cases = [
    { label: 'dark cookie beats light OS', cookie: 'theme=dark', systemDark: false, expected: 'dark' },
    { label: 'light cookie beats dark OS', cookie: 'theme=light', systemDark: true, expected: 'light' },
    { label: 'cookie without space after semicolon matches', cookie: 'a=1;theme=dark', systemDark: false, expected: 'dark' },
    { label: 'invalid cookie falls back to dark OS', cookie: 'theme=bogus', systemDark: true, expected: 'dark' },
    { label: 'no cookie follows dark OS', cookie: '', systemDark: true, expected: 'dark' },
    { label: 'no cookie follows light OS', cookie: '', systemDark: false, expected: 'light' },
  ];

  for (const { label, cookie, systemDark, expected } of cases) {
    const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/' });
    for (const part of cookie.split(';').filter(Boolean)) dom.window.document.cookie = part;
    const media = createMediaMock(systemDark);
    runInNewContext(themeServer.themeBoot, {
      document: dom.window.document,
      matchMedia: media.matchMedia,
    });
    assert.equal(dom.window.document.documentElement.dataset.theme, expected, `${label}: data-theme`);
    assert.equal(dom.window.document.documentElement.style.colorScheme, expected, `${label}: colorScheme`);
    dom.window.close();
  }

  // Never throws even if matchMedia is missing.
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  assert.doesNotThrow(() => runInNewContext(themeServer.themeBoot, { document: dom.window.document }));
  dom.window.close();
});

test('useTheme is SSR-safe: returns null before mount without touching DOM globals', () => {
  let snapshot;
  function Probe() {
    snapshot = themeClient.useTheme();
    return h('span', null, snapshot.theme ?? 'pending');
  }
  const html = renderToString(h(Probe));
  assert.equal(html, '<span>pending</span>');
  assert.equal(snapshot.theme, null);
  assert.equal(snapshot.resolvedTheme, null);
  assert.equal(typeof snapshot.setTheme, 'function');
  assert.equal(typeof snapshot.toggleTheme, 'function');
});

test('useTheme observes <html data-theme> mutations and matchMedia changes when unset', async () => {
  const { dom, media, container, cleanup } = installDom({ systemDark: false });
  const root = createRoot(container);
  let state;
  function Probe() {
    state = themeClient.useTheme();
    return h('span', null, state.theme ?? 'null');
  }
  try {
    await act(async () => root.render(h(Probe)));
    assert.equal(state.theme, 'light');
    assert.equal(state.resolvedTheme, 'light');
    assert.equal(dom.window.document.documentElement.getAttribute('data-theme'), null, 'does not stamp data-theme when unset and no cookie');

    // OS preference changes while unset -> hook follows OS.
    await act(async () => media.change(true));
    assert.equal(state.theme, 'dark');
    assert.equal(state.resolvedTheme, 'dark');

    // External mutation to <html data-theme> -> MutationObserver updates hook.
    await act(async () => {
      dom.window.document.documentElement.dataset.theme = 'light';
      await new Promise((r) => setTimeout(r, 0));
    });
    assert.equal(state.theme, 'light');
    assert.equal(state.resolvedTheme, 'light');

    // Removing <html data-theme> falls back to OS (currently dark).
    await act(async () => {
      dom.window.document.documentElement.removeAttribute('data-theme');
      await new Promise((r) => setTimeout(r, 0));
    });
    assert.equal(state.theme, 'dark');

    await act(async () => root.unmount());
    assert.equal(media.listenerCount(), 0, 'cleans up matchMedia listener on unmount');
  } finally {
    cleanup();
  }
});

test('useTheme tracks OS changes after themeBoot until user saves a choice via setTheme or toggleTheme', async () => {
  const { dom, media, container, cleanup } = installDom({ url: 'https://example.test/', systemDark: false });
  runInNewContext(themeServer.themeBoot, {
    document: dom.window.document,
    matchMedia: media.matchMedia,
  });
  assert.equal(dom.window.document.documentElement.dataset.theme, 'light');
  assert.equal(dom.window.document.documentElement.style.colorScheme, 'light');

  const root = createRoot(container);
  let state;
  function Probe() {
    state = themeClient.useTheme();
    return null;
  }
  try {
    await act(async () => root.render(h(Probe)));
    assert.equal(state.theme, 'light');

    // No cookie saved yet: OS change updates both hook and <html data-theme> + colorScheme.
    await act(async () => media.change(true));
    assert.equal(state.theme, 'dark');
    assert.equal(dom.window.document.documentElement.dataset.theme, 'dark');
    assert.equal(dom.window.document.documentElement.style.colorScheme, 'dark');

    // Explicit toggle saves cookie and syncs DOM.
    await act(async () => state.toggleTheme());
    assert.equal(state.theme, 'light');
    assert.equal(dom.window.document.documentElement.dataset.theme, 'light');
    assert.equal(dom.window.document.documentElement.style.colorScheme, 'light');
    assert.equal(dom.window.document.cookie, 'theme=light');
    const httpsCookie = dom.cookieJar.getCookiesSync('https://example.test/').find((c) => c.key === 'theme');
    assert.equal(httpsCookie?.secure, true, 'sets Secure on https');

    // Once saved, OS changes are ignored.
    await act(async () => media.change(false));
    await act(async () => media.change(true));
    assert.equal(state.theme, 'light');
    assert.equal(dom.window.document.documentElement.dataset.theme, 'light');

    // Explicit setTheme switches to dark and updates cookie.
    await act(async () => state.setTheme('dark'));
    assert.equal(state.theme, 'dark');
    assert.equal(state.resolvedTheme, 'dark');
    assert.equal(dom.window.document.documentElement.dataset.theme, 'dark');
    assert.equal(dom.window.document.documentElement.style.colorScheme, 'dark');
    assert.equal(dom.window.document.cookie, 'theme=dark');

    await act(async () => root.unmount());
  } finally {
    cleanup();
  }
});

test('useTheme omits Secure cookie attribute on http:// origins and stays in sync with ThemeToggle', async () => {
  const { dom, container, cleanup } = installDom({ url: 'http://localhost:3000/', systemDark: false });
  const root = createRoot(container);
  let state;
  function Harness() {
    state = themeClient.useTheme();
    return h('div', null, h(themeClient.ThemeToggle), h('output', null, state.theme ?? ''));
  }
  try {
    await act(async () => root.render(h(Harness)));
    assert.equal(state.theme, 'light');
    const button = container.querySelector('.ak-theme-toggle');
    assert.equal(button.getAttribute('aria-pressed'), 'false');

    await act(async () => {
      button.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
    assert.equal(state.theme, 'dark');
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(dom.window.document.documentElement.dataset.theme, 'dark');
    assert.equal(dom.window.document.documentElement.style.colorScheme, 'dark');
    assert.equal(dom.window.document.cookie, 'theme=dark');
    const httpCookie = dom.cookieJar.getCookiesSync('http://localhost:3000/').find((c) => c.key === 'theme');
    assert.equal(httpCookie?.secure, false, 'omits Secure on http');

    await act(async () => root.unmount());
  } finally {
    cleanup();
  }
});
