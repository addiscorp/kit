# @addiscorp/kit

The header, footer and theme every Addis site shares.

**Menu structure = kit. Menu content = per app.** The kit owns how the
header, menu, footer and theme are built and how they behave; each app only
says what's in them (its groups, items, buttons) and sets its brand colours.
Nothing about one app's menu belongs in the kit.

## Use it

```sh
npm install github:addiscorp/kit#v0.1.0
```

```tsx
import '@addiscorp/kit/kit.css';
import { Header, Footer, HeaderButton, PersonIcon, themeBoot } from '@addiscorp/kit';

// In <head>, before paint: <script dangerouslySetInnerHTML={{ __html: themeBoot }} />

<Header
  brand={{ name: 'simien', mark: <img src="/mark.png" alt="" /> }}
  groups={[
    { id: 'docs', label: 'docs', items: [{ id: 'start', title: 'Start an app', href: '/docs/start/' }] },
    { id: 'menu', label: 'menu', items: [{ id: 'github', title: 'GitHub', href: 'https://github.com/simienapp' }] },
    { id: 'more', label: 'Matches', searchOnly: true, items: [/* found only by searching */] },
  ]}
  pathname={pathname}
  navigate={(href) => router.push(href)}
  Link={Link}          // your framework's link; a plain <a> by default
  start={<HeaderButton name="account" label="Account" variant="profile" icon={<PersonIcon />}>…</HeaderButton>}
  end={<>{/* notifications, settings, anything */}</>}
  placeholder="Search the docs"
/>

<Footer />
```

## What the kit does, so no app has to

- **The menu**: the brand button opens it; ⌘M / Ctrl+M opens and closes it; ⌘S, Ctrl+S or `/` opens it on search; typing anywhere searches; ↑ ↓ move, Enter opens, 1–9 open a numbered tile, Esc closes, `?` lists the shortcuts. A click outside or a navigation closes it.
- **Groups** are tiles (numbered 1–9 in order across groups) or rows (`layout: 'list'`); a `searchOnly` group appears only as search matches. An item has a `href` or an `onSelect`, an optional `icon`, `detail` and `keywords`.
- **`HeaderButton`**: a round button with a popover, one popover open at a time with the menu: account, notifications (`badge`), settings, or anything else.
- **`Footer`**: who makes the site, the one copyright line (Addis Corp by default; `owner` changes it); the product's license (`MIT license`, to `/license/`) when `license` is passed; Terms and Privacy, which every Addis site links to the same pages on addisresearch.com (`TERMS_HREF`, `PRIVACY_HREF`), folded on a phone (600px and narrower) into one "legal" link to addisresearch.com/legal/ (`LEGAL_HREF`), which links to both; `extra`, a site's own control just before the theme switch (a button styled `ak-theme-toggle`); the light/dark switch.
- **Theme**: `ThemeScript` (or `themeBoot`) sets `<html data-theme>` and `color-scheme` before paint (a `theme` cookie wins, else the system); `themeFromCookie` validates the `theme` cookie on the server; `ThemeToggle` switches and remembers; `useTheme` observes `<html data-theme>` and system changes on the client. Server-safe helpers (`ThemeScript`, `themeFromCookie`, `themeBoot`) live in a module without `'use client'` and are also available from `@addiscorp/kit/theme/server` (client hook and switch from `@addiscorp/kit/theme` or `@addiscorp/kit`).

## The license

Addis products are MIT (APS 17). One `License` describes a product's license,
and the same value drives everything a site shows about it, so the footer, the
badge, the page and the LICENSE file can't disagree.

```tsx
import { LicenseView, MIT_LICENSE, mitLicense, type License } from '@addiscorp/kit';

const license: License = {};                                            // MIT, Copyright (c) 2026 Sami Fouad
const harar: License = { source: 'https://github.com/addiscorp/harar' }; // public: the source is linked
const p8: License = {                                                   // a fork keeps its upstream notices, above ours
  github: 'samifouad',
  upstream: [{ year: 2025, holder: 'Di Wu', github: 'wudi' }],
  preface: 'p8 began as a fork of php-rs by Di Wu.',
};

<ToolSite tool="harar" license={harar}>…</ToolSite>       // footer: "MIT license" → /license/, then "source"
<Hero … status="alpha" license={harar} />                 // ( Status: Alpha ) ( License: MIT ) above the buttons; License → /license/
<ProductPills status="beta" license={license} />          // the same pair on any other page
<DocsLayout … license={harar}>…</DocsLayout>              // the same footer line
<Footer license={license} />                               // any site's footer
<LicenseView product="harar" license={harar} note={…} />  // the page: summary line, note, source, the full text
```

- **`mitLicense(license)`** is the LICENSE file's text, byte for byte (tested against harar's and p8's files); **`MIT_LICENSE`** is the default one.
- **`source`** is only for a public repository. Without it nothing links to a repository and nothing says "open source".
- **`note`** on the page is for what the product must add: a part that keeps an upstream license.
- **`href`** moves the page from `/license/`.

## The account control

`AccountMenu` is the standard account control for every Addis app (Sami, 5 Dec), top right, often in the
Header's `end` slot. Signed out, it shows a plain "Sign in". Signed in, it shows a pill with the photo
(or initial) in a ring and the first name. The pill opens a small menu:
- the photo again, with a pencil to change it;
- the name and email;
- the account links;
- "Sign out".

Escape, a click outside, or focus leaving closes the menu.

```tsx
import { AccountMenu, accountLinks } from '@addiscorp/kit';

<AccountMenu
  who={{ name: 'Meron Tesfaye', initial: 'M', email: 'meron@example.com', avatarUrl }} // or null
  signInHref="/auth/login/?returnTo=%2F"
  signOut={{ action: '/auth/signout/' }}        // or { onSelect: () => … } in a desktop app
  links={accountLinks()}                        // account.addisresearch.com's sections (the default)
  ring="#FFE14D"                                // any CSS background; the addis flag by default
  action={<a href="/dashboard/">Dashboard</a>}  // optional, beside the pill
/>
```

A pre-rendered page renders it with `who={null}`, an `id`, and `read`, its own strict reader of the
display cookies. `read` fills the control on every mount, client-side navigations included. Right after
the control, the page puts the script `accountScript(id, readSource)` returns, which fills it before
first paint. That script carries a `__name` stand-in, because Cloudflare's bundler adds calls to one.
Signed in with no one to show gives a bare "Sign out". `labels` translates the words. The helpers
(`accountLinks`, `accountScript`, `fillAccount`, `ADDIS_RING`, the types) live in a module without
`'use client'`, so a server component can call them. `read` is a function, so render `<AccountMenu read={…}>`
from a client component: a server component can't pass a function to it.

## Make it yours

- **Colours and fonts** are variables. Set your brand's after importing `kit.css`:
  ```css
  :root { --ak-accent: #9a6b0c; --ak-ground: #fafaf8; --ak-display: var(--font-display); }
  :root[data-theme="dark"] { --ak-accent: #e2b54a; --ak-ground: #0b0c0e; }
  ```
  `--ak-ground`, `--ak-panel`, `--ak-menu`, `--ak-tile`, `--ak-ink`, `--ak-soft`, `--ak-accent`, `--ak-edge`, `--ak-header-bg`, `--ak-font`, `--ak-display`, `--ak-width`, `--ak-topbar-h`.
- **One item drawn your way**: `renderItem={(item, { active, current, shortcut, layout }) => …}`; return `undefined` to keep the kit's.
- **A different layout entirely**: `useMenu({ groups, pathname, navigate })` is all the behaviour as a hook; wrap your own markup in `<HeaderProvider menu={menu}>` and use `Launcher`, `MenuPanel`, `MenuItems`, `HeaderButton` and `ShortcutsHelp` as you need them.

## A tool's site

Every Addis tool (rixse, mirab, woreda, kebele, gelada, harar, p8, securecore, gild) gets the
same site, after zega.dev: a hero with the install commands under the
headline and a demo reel beside it, three benefits, the other Addis tools; and
docs after rixse.dev. **Structure = kit, content = per site**: a site passes
words, commands and demo lines, never markup of its own. The tools' marks and
colours live here too, so every site and the family list agree.

```tsx
import '@addiscorp/kit/kit.css';
import '@addiscorp/kit/tool.css';
import { ToolSite, Hero, Why, DocsLayout, Code, Step, Callout } from '@addiscorp/kit';

<ToolSite tool="mirab" Link={Link}>
  <Hero
    headline={{ before: 'Agents in VMs on ', accent: 'your own machine', after: '.' }}
    sub="The agent never holds a credential."
    github="https://github.com/addiscorp/mirab"
    installs={[{ label: 'install the cli', command: 'curl -fsSL https://mirab-releases.addisresearch.com/install.sh | sh' }]}
    reel={[{ title: '~/ops', caption: 'an agent is a folder', lines: [{ text: 'mirab init ops', kind: 'command' }] }]}
  />
  <Why tool="mirab" benefits={[…three…]} />
</ToolSite>

<DocsLayout tool="mirab" pages={[{ href: '/docs/', title: 'Overview' }]} pathname={pathname} title="Overview" lede="…" Link={Link}>
  …
</DocsLayout>
```

- **Status and license**: nothing is 1.0 yet, so every tool's hero says where it stands and how it's licensed, in two pills of one shape, side by side above the buttons: ( Status: Alpha | Beta ) ( License: MIT ). The pills carry only that; anything longer goes in the words. `ProductPills` is the pair for any other page; `StatusPill`, `LicensePill`, `statusText` and `LICENSE_PILL_TEXT` are its parts.
- **The header** is the mark, the name and `docs`. A tool that has more to link adds it after docs with `links` (p8: `links={[{ label: 'test suite', href: 'https://p8-test-suite.addisresearch.com' }]}`).
- **The reel** is CSS only: its scenes play in turn, 5 s each, and each scene's lines appear one after another. With reduced motion it shows the first scene, still.
- **Colours**: `data-tool` picks the tool's palette (`src/tool/palettes.css`, generated from its colour layout): one pale ground in light mode, a ground tinted with the brand in dark. The kit's footer and theme switch take the same colours.
- **Marks** (`MARKS`, `<Mark tool size />`) are inline SVG for light and dark; the cut-outs between parts are `var(--ak-cut)`, set to whatever is behind the mark.
- **Fonts**: the site loads Urbanist, Instrument Sans and JetBrains Mono.

## Graphite dark defaults and adoption

`src/kit.css` is the shared theme source. Both explicit dark mode and the system-dark
fallback use Graphite: ground `#151619`, panel/tile `#1D1F23`, menu `#282B30`, ink
`#F1F2F4`, secondary text `#B9BEC6`, edge `#3A3E46`, neutral link/focus accent
`#E0E5EB`, semantic green `#72CE9C` and red `#FF8388` (`--ak-green` / `--ak-red`).
Light defaults and the flag ring are unchanged. The Addis tile and official flag
colours are marks, not theme tokens; keep them unchanged in either theme.

Consumers inherit these defaults only after installing this revision or a release
containing it. A pinned npm version does not update itself. Sites overriding `--ak-*`
keep their own values and must update those overrides separately. `ToolSite` maps
`--ak-*` to its `--akt-*` palette: its shared dark ink/soft adopt Graphite, while
`src/tool/palettes.css` keeps product grounds, cards, accents and explicit text
exceptions (including Gild). No product layout or demo changes are required.

The Addis homepage review pins the exact Git commit of this change over HTTPS.
`npm ci` builds the Git dependency with its `prepare` script, so preview and CI use
these sources without an unpublished npm version or a local sibling checkout.
Review/merge Kit first, then the linked site PR. A release is optional for that
commit-pinned preview; ordinary npm consumers need a later Kit version and lockfile
bump. If the site switches back to an npm version, publish that version before
updating and rebuilding the consumer. This PR does not publish or merge anything.

## Develop

```sh
npm install
npm run typecheck
npm test          # builds dist/, then drives the header and footer in a DOM (jsdom)
```

## License

[MIT](LICENSE)
