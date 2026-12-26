// The tool site as a visitor meets it: rendered to HTML the way a server sends it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const React = await import('react');
const { renderToString } = await import('react-dom/server');
const kit = await import('../dist/index.js');
const h = React.createElement;
const page = (el) => new JSDOM(renderToString(el)).window.document;

const reel = [
  { title: 'one', caption: 'first', lines: [{ text: 'mirab dev', kind: 'command' }, { text: 'ready', kind: 'highlight' }] },
  { title: 'two', caption: 'second', lines: [{ text: 'ls' }] },
];

test('every tool has both marks, a palette and a site', () => {
  const css = readFileSync(new URL('../dist/tool.css', import.meta.url), 'utf8');
  for (const tool of kit.TOOLS) {
    assert.ok(kit.MARKS[tool.id].light.includes('<'), `${tool.id} light mark`);
    assert.ok(kit.MARKS[tool.id].dark.includes('<'), `${tool.id} dark mark`);
    assert.match(css, new RegExp(`\\.akt\\[data-tool="${tool.id}"\\] \\{[^}]*--akt-accent:`), `${tool.id} light palette`);
    assert.match(css, new RegExp(`:root\\[data-theme="dark"\\] \\.akt\\[data-tool="${tool.id}"\\] \\{[^}]*--akt-ground:`), `${tool.id} dark palette`);
  }
});

test('the site wraps the page in the tool’s colours, with only docs in the header', () => {
  const doc = page(h(kit.ToolSite, { tool: 'harar' }, h('p', { id: 'body' }, 'hi')));
  const root = doc.querySelector('.akt');
  assert.equal(root.getAttribute('data-tool'), 'harar');
  assert.deepEqual([...doc.querySelectorAll('.akt-header nav a')].map((a) => [a.textContent, a.getAttribute('href')]), [['docs', '/docs/']]);
  assert.equal(doc.querySelector('.akt-brand').getAttribute('href'), '/');
  assert.ok(doc.querySelector('.akt-brand .akt-mark .akt-light'), 'light mark');
  assert.ok(doc.querySelector('.akt-brand .akt-mark .akt-dark'), 'dark mark');
  assert.ok(doc.getElementById('body'));
  assert.doesNotMatch(doc.querySelector('.ak-foot').textContent, /harar\.addisresearch\.com/, 'the footer leaves out the site\'s own address (Sami, 27 Nov)');
});

test('a site can add its own header links, after docs', () => {
  const doc = page(h(kit.ToolSite, { tool: 'p8', links: [{ label: 'test suite', href: 'https://p8-test-suite.addisresearch.com' }] }, h('p', null, 'hi')));
  assert.deepEqual([...doc.querySelectorAll('.akt-header nav a')].map((a) => [a.textContent, a.getAttribute('href')]),
    [['docs', '/docs/'], ['test suite', 'https://p8-test-suite.addisresearch.com']]);
});

test('the hero has the headline, the buttons, every install command and the reel', () => {
  const doc = page(h(kit.Hero, {
    headline: { before: 'Agents in VMs on ', accent: 'your own machine', after: '.' }, sub: 'No keys inside.',
    github: 'https://github.com/addiscorp/mirab',
    installs: [{ label: 'install the cli', command: 'curl -fsSL https://mirab.addisresearch.com/install.sh | sh' }, { label: 'or', command: 'npm i -g mirab' }],
    reel,
  }));
  assert.equal(doc.querySelector('h1').textContent, 'Agents in VMs on your own machine.');
  assert.equal(doc.querySelector('h1 em').textContent, 'your own machine');
  assert.deepEqual([...doc.querySelectorAll('.akt-btn')].map((a) => a.getAttribute('href')), ['/docs/', 'https://github.com/addiscorp/mirab']);
  assert.deepEqual([...doc.querySelectorAll('.akt-cmd code')].map((c) => c.textContent), ['$ curl -fsSL https://mirab.addisresearch.com/install.sh | sh', '$ npm i -g mirab']);
  assert.equal(doc.querySelectorAll('.akt-copy').length, 2);
  assert.equal(doc.querySelectorAll('.akt-scene').length, 2);
  assert.equal(doc.querySelectorAll('.akt-dots i').length, 2);
  assert.equal(doc.querySelector('.ak-pills'), null);
});

test('a tool that can’t be installed yet says why, and shows no install commands or private source', () => {
  const doc = page(h(kit.Hero, { headline: { before: 'PHP, in ', accent: 'pure Rust' }, sub: 'Not released yet.', status: 'alpha', installs: [], reel }));
  assert.equal(doc.querySelector('.akt-sub').textContent, 'Not released yet.');
  assert.equal(doc.querySelector('.ak-status').textContent, 'Status: Alpha');
  assert.deepEqual([...doc.querySelectorAll('.akt-btn')].map((a) => a.textContent), ['docs'], 'no GitHub button for private source');
  assert.equal(doc.querySelector('.akt-installs'), null);
});

test('the reel plays its scenes in turn: each starts when the one before ends, and its lines follow one another', () => {
  const doc = page(h(kit.Reel, { scenes: reel }));
  const scenes = [...doc.querySelectorAll('.akt-scene')].map((s) => s.style.animation);
  assert.deepEqual(scenes, ['akt-scene-2 10s 0s infinite both', 'akt-scene-2 10s 5s infinite both']);
  const lines = [...doc.querySelectorAll('.akt-ln')].map((l) => [l.className, l.style.animation]);
  assert.deepEqual(lines, [
    ['akt-ln akt-command', 'akt-line 10s 0.30s infinite both'],
    ['akt-ln akt-highlight', 'akt-line 10s 0.75s infinite both'],
    ['akt-ln akt-output', 'akt-line 10s 5.30s infinite both'],
  ]);
  assert.match(doc.querySelector('style').textContent, /@keyframes akt-scene-2\{.*50\.00%,100%\{opacity:0\}/);
});

test('why lists three benefits and the other tools, linked to their sites, never this one', () => {
  const doc = page(h(kit.Why, { tool: 'woreda', benefits: [{ title: 'a', text: '1' }, { title: 'b', text: '2' }, { title: 'c', text: '3' }] }));
  assert.equal(doc.querySelector('h2').textContent, 'Why woredathe short version');
  assert.equal(doc.querySelectorAll('.akt-dash').length, 3);
  const rows = [...doc.querySelectorAll('.akt-row')];
  assert.deepEqual(rows.map((r) => r.getAttribute('href')), kit.FAMILY.filter((id) => id !== 'woreda').map((id) => `https://${kit.toolInfo(id).domain}`));
  assert.ok(!rows.some((r) => r.getAttribute('href') === 'https://woreda.addisresearch.com'), 'woreda must not list itself');
});

// Sami, 28 Nov: the card is "More from Addis", with no line under the title. ava leads; simien is in; rixse and
// kebele are out (their sites stay, so they keep their marks and colours). Sami, 5 Dec: gelada back in gild's place.
test('"More from Addis": ava first, then p8, simien, mirab, woreda, gelada, harar, SecureCore; no subtitle', () => {
  const benefits = [{ title: 'a', text: '1' }, { title: 'b', text: '2' }, { title: 'c', text: '3' }];
  const card = page(h(kit.Why, { tool: 'rixse', benefits })).querySelector('.akt-family').parentElement;
  const h3 = card.querySelector('h3');
  assert.equal(h3.textContent, 'More from Addis');
  assert.equal(h3.querySelector('small'), null);
  const rows = [...card.querySelectorAll('.akt-row')].map((r) => [r.querySelector('strong').textContent, r.getAttribute('href')]);
  assert.deepEqual(rows, [
    ['ava', 'https://heyava.ca'], ['p8', 'https://p8.addisresearch.com'], ['simien', 'https://simien.dev'], ['mirab', 'https://mirab.addisresearch.com'],
    ['woreda', 'https://woreda.addisresearch.com'], ['gelada', 'https://gelada.addisresearch.com'], ['harar', 'https://harar.addisresearch.com'], ['SecureCore', 'https://securecore.addisresearch.com'],
  ]);
  // Every row draws its own mark.
  assert.ok([...card.querySelectorAll('.akt-row strong')].every((s) => s.querySelector('svg')));
  // A site that builds its own Why (securecore) uses the same card.
  assert.equal(page(h(kit.MoreFromAddis, { tool: 'rixse' })).querySelector('.akt-card').outerHTML, card.outerHTML);
});

test('docs mark the page you are on, with or without a trailing slash', () => {
  const pages = [{ href: '/docs/', title: 'Overview' }, { href: '/docs/install/', title: 'Install' }];
  for (const pathname of ['/docs/install', '/docs/install/']) {
    const doc = page(h(kit.DocsLayout, { tool: 'p8', pages, pathname, title: 'Install', lede: 'Get p8.' }, h('p', null, 'x')));
    assert.deepEqual([...doc.querySelectorAll('.akt-side nav a[aria-current="page"]')].map((a) => a.textContent), ['Install']);
  }
  const doc = page(h(kit.DocsLayout, { tool: 'p8', pages, pathname: '/docs/', title: 'Overview', note: 'n' }, h(kit.Code, null, 'p8 hello.php')));
  assert.equal(doc.querySelector('.akt-doc h1').textContent, 'Overview');
  assert.equal(doc.querySelector('.akt-side .akt-brand').textContent, 'p8docs');
  assert.equal(doc.querySelector('.akt-code pre').textContent, 'p8 hello.php');
  assert.ok(doc.querySelector('.akt-code .akt-copy'));
});

test('a tool with a display name shows it everywhere it is named; the others show their id', () => {
  const benefits = [{ title: 'a', text: '1' }, { title: 'b', text: '2' }, { title: 'c', text: '3' }];
  const site = page(h(kit.ToolSite, { tool: 'securecore' }, h(kit.Why, { tool: 'securecore', benefits })));
  assert.equal(site.querySelector('.akt-header .akt-brand').textContent, 'SecureCore');
  assert.equal(site.querySelector('.akt-why h2').textContent, 'Why SecureCorethe short version');
  const docs = page(h(kit.DocsLayout, { tool: 'securecore', pages: [{ href: '/docs/', title: 'Overview' }], pathname: '/docs/', title: 'Overview' }, h('p', null, 'x')));
  assert.equal(docs.querySelector('.akt-side .akt-brand').textContent, 'SecureCoredocs');
  // In another tool's family list: the display name for securecore, the id for every other tool.
  const names = [...page(h(kit.Why, { tool: 'harar', benefits })).querySelectorAll('.akt-row strong')].map((s) => s.textContent);
  assert.deepEqual(names, kit.FAMILY.filter((id) => id !== 'harar').map((id) => (id === 'securecore' ? 'SecureCore' : id)));
  assert.equal(page(h(kit.ToolSite, { tool: 'harar' }, null)).querySelector('.akt-brand').textContent, 'harar');
});

test('a site’s footnote is a line in its footer, on the site and in its docs; without one there is none', () => {
  const note = 'WordPress® is a registered trademark of the WordPress Foundation.';
  const site = page(h(kit.ToolSite, { tool: 'securecore', footnote: note }, h('p', null, 'hi')));
  assert.equal(site.querySelector('.ak-foot .ak-foot-note').textContent, note);
  const docs = page(h(kit.DocsLayout, { tool: 'securecore', pages: [], pathname: '/docs/', title: 'Overview', footnote: note }, h('p', null, 'x')));
  assert.equal(docs.querySelector('.ak-foot .ak-foot-note').textContent, note);
  assert.equal(page(h(kit.ToolSite, { tool: 'harar' }, h('p', null, 'hi'))).querySelector('.ak-foot-note'), null);
});

test('a "works with" card takes the third benefit’s place: logos where given, names always, notes under them', () => {
  const works = {
    title: 'Works with',
    items: [
      { name: 'WordPress', logo: { light: '/logos/w.png', dark: '/logos/w-white.png' }, note: 'core stays on your PHP' },
      { name: 'WooCommerce', note: 'runs trusted, outside the sandbox' },
      { name: 'Some Plugin', logo: { light: '/icons/some.png' } },
    ],
  };
  const doc = page(h(kit.Why, { tool: 'securecore', benefits: [{ title: 'a', text: '1' }, { title: 'b', text: '2' }], works }));
  const cards = [...doc.querySelectorAll('.akt-cards > .akt-card')];
  assert.deepEqual(cards.map((c) => c.querySelector('h3').firstChild.textContent), ['a', 'b', 'Works with', 'More from Addis']);
  const rows = [...cards[2].querySelectorAll('.akt-work')];
  assert.deepEqual(rows.map((r) => r.querySelector('strong').textContent), ['WordPress', 'WooCommerce', 'Some Plugin']);
  // Light and dark logos, switched by the theme like the marks; one logo when it reads on both grounds.
  assert.deepEqual([...rows[0].querySelectorAll('.akt-mark img')].map((i) => [i.className, i.getAttribute('src')]),
    [['akt-light', '/logos/w.png'], ['akt-dark', '/logos/w-white.png']]);
  const note = (row) => row.querySelector(':scope > div > span');
  assert.equal(note(rows[0]).textContent, 'core stays on your PHP');
  // A name the owner allows only as plain text has no image at all.
  assert.equal(rows[1].querySelector('img'), null);
  assert.equal(note(rows[1]).textContent, 'runs trusted, outside the sandbox');
  assert.deepEqual([...rows[2].querySelectorAll('img')].map((i) => i.getAttribute('src')), ['/icons/some.png']);
  assert.equal(note(rows[2]), null);
  // Three benefits and no card: as before.
  const three = page(h(kit.Why, { tool: 'woreda', benefits: [{ title: 'a', text: '1' }, { title: 'b', text: '2' }, { title: 'c', text: '3' }] }));
  assert.equal(three.querySelector('.akt-works'), null);
  assert.equal(three.querySelectorAll('.akt-cards > .akt-card').length, 4);
});

const shot = (name) => ({ light: `/shots/${name}-light.png`, dark: `/shots/${name}-dark.png`, alt: `the ${name} screen`, width: 1440, height: 900 });

test('an app’s hero shows the app: its screenshot in both themes, under the words, and no reel', () => {
  const doc = page(h(kit.Hero, { headline: { before: 'a ', accent: 'b' }, sub: 's', installs: [], shot: shot('channel') }));
  assert.ok(doc.querySelector('.akt-hero').classList.contains('akt-hero-app'));
  assert.equal(doc.querySelector('.akt-reel'), null);
  const imgs = [...doc.querySelectorAll('.akt-screen img')];
  assert.deepEqual(imgs.map((i) => [i.getAttribute('src'), i.className, i.getAttribute('alt'), i.getAttribute('width'), i.getAttribute('loading')]), [
    ['/shots/channel-light.png', 'akt-light', 'the channel screen', '1440', 'eager'],
    ['/shots/channel-dark.png', 'akt-dark', 'the channel screen', '1440', 'eager'],
  ]);
});

test('the theme shows one of a screenshot’s two images', () => {
  const css = readFileSync(new URL('../dist/tool.css', import.meta.url), 'utf8');
  assert.match(css, /\.akt-screen \.akt-dark \{ display: none; \}/);
  assert.match(css, /:root\[data-theme="dark"\] \.akt-screen \.akt-light \{ display: none; \}/);
  assert.match(css, /:root:not\(\[data-theme="light"\]\) \.akt-screen \.akt-dark \{ display: block; \}/);
});

test('the tour shows each screen with what it’s for, loaded as the visitor scrolls', () => {
  const features = [{ title: 'Org', text: 'seats', shot: shot('org') }, { title: 'Access', text: 'rules', shot: { ...shot('access'), dark: undefined } }];
  const doc = page(h(kit.Tour, { features }));
  const rows = [...doc.querySelectorAll('.akt-feature')];
  assert.deepEqual(rows.map((r) => r.querySelector('h3').textContent), ['Org', 'Access']);
  assert.deepEqual(rows.map((r) => r.querySelectorAll('img').length), [2, 1]);
  assert.ok([...doc.querySelectorAll('img')].every((i) => i.getAttribute('loading') === 'lazy'));
});

// The theme hides one of a mark's two <svg>s with display:none, and a gradient or path defined in a
// hidden <svg> paints nothing where it is referenced. So each variant may only point at ids it defines,
// and no id may be defined by both (the first definition in the page would win).
test('every mark only refers to ids it defines itself, and its two variants share no id', () => {
  for (const tool of kit.TOOLS) {
    const ids = {};
    for (const v of ['light', 'dark']) {
      const svg = kit.MARKS[tool.id][v];
      ids[v] = new Set([...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
      for (const [, ref] of svg.matchAll(/(?:url\(#|href="#)([^)"]+)/g)) assert.ok(ids[v].has(ref), `${tool.id} ${v} refers to #${ref}, which it doesn't define`);
    }
    for (const id of ids.light) assert.ok(!ids.dark.has(id), `${tool.id}: both variants define #${id}`);
  }
});

test('gild’s mark is the gilded g: ivory tile in light, gold tile in dark (Sami, 27 Nov)', () => {
  const { light, dark } = kit.MARKS.gild;
  assert.match(light, /stop-color="#FBF4E2"/);
  assert.match(dark, /stop-color="#EDC65E"/);
  for (const svg of [light, dark]) {
    assert.doesNotMatch(svg, /#F38020/i, 'the orange robot is gone');
    assert.equal((svg.match(/<use /g) ?? []).length, 8, 'six echoes, the halo and the g');
  }
  const doc = page(h(kit.ToolSite, { tool: 'gild' }, h('p', null, 'x')));
  const mark = doc.querySelector('.akt-brand .akt-mark');
  assert.ok(mark.querySelector('svg.akt-light #akt-gild-l-g') && mark.querySelector('svg.akt-dark #akt-gild-d-g'));
});

test('tool.css: rectangular surfaces use progressive squircles with scaled radii; dots and dashes stay round', () => {
  const css = readFileSync(new URL('../dist/tool.css', import.meta.url), 'utf8');
  const start = css.indexOf('@supports (corner-shape: squircle)');
  assert.ok(start >= 0, 'tool.css has an @supports (corner-shape: squircle) block');
  const end = css.indexOf('}\n}', start);
  const block = css.slice(start, end >= 0 ? end + 3 : undefined);
  for (const sel of [
    '.akt-screen', '.akt-reel', '.akt-card', '.akt-callout', '.akt-step',
    '.akt-code pre', '.akt-btn', '.akt-cmd', '.akt-side nav a', '.akt-copy',
  ]) {
    assert.ok(block.includes(sel), `${sel} adopts corner-shape: squircle`);
  }
  assert.match(block, /\.akt-screen, \.akt-reel, \.akt-card, \.akt-callout, \.akt-step \{ corner-shape: squircle; border-radius: 18px; \}/);
  for (const keepRound of ['.akt-chrome', '.akt-tab', '.akt-dots', '.akt-dash']) {
    assert.ok(!block.includes(keepRound), `${keepRound} stays circular or a pill dash`);
  }
});

test('tile marks (p8, securecore, simien) draw superellipse paths instead of rounded-rect tiles', () => {
  for (const id of ['p8', 'securecore', 'simien']) {
    for (const v of ['light', 'dark']) {
      const svg = kit.MARKS[id][v];
      assert.doesNotMatch(svg, /<rect[^>]*rx="(?:5\.3|22)"/, `${id} ${v} uses a superellipse tile path`);
      assert.match(svg, /<path d="M/, `${id} ${v} has a superellipse tile path`);
    }
  }
});
