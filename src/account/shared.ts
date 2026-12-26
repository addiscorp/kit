// The account control's plain parts: its types, words, links, ring, and the function that fills a
// pre-rendered control. No 'use client': a server component (a layout, say) can call these and gets the
// real values, not client references. The component itself is in ./index.tsx.

/** Who is signed in, as the control shows them. */
export type AccountWho = {
  name: string;
  /** One character, shown when there is no photo. */
  initial: string;
  /** An https URL without credentials. */
  avatarUrl?: string;
  email?: string;
};

/**
 * What a page knows about who is signed in: signed in with no one to show gives a bare "Sign out".
 * `signInHref`, when given, replaces where "Sign in" goes: a pre-rendered page's own path and query.
 */
export type AccountState = { signedIn: boolean; who: AccountWho | null; signInHref?: string };

export type AccountIcon = 'account' | 'security' | 'apps' | 'support' | 'family';

export type AccountLink = { label: string; href: string; icon?: AccountIcon };

/** The words the control shows, for an app that translates them. */
export type AccountLabels = {
  signIn: string; signOut: string;
  /** The pill's accessible name while no one is filled in. */
  menu: string;
  /** The pill's accessible name once someone is: `{name}` becomes their name, so a screen reader hears who is signed in. */
  menuNamed: string;
  /** The theme switch's row in the menu (phones). */
  theme: string;
  changePicture: string;
};

export const ACCOUNT_LABELS: AccountLabels = { signIn: 'Sign in', signOut: 'Sign out', menu: 'Your account', menuNamed: 'Signed in as {name}', theme: 'Appearance', changePicture: 'Change your picture' };

/**
 * account.addisresearch.com's sections for every Addis account (addiscorp/account lib/account-paths.ts, without
 * the staff-only ones), in its order and words; `family` adds Ava's Family. Titles only: short labels
 * translate cleanly.
 */
export function accountLinks(origin = 'https://account.addisresearch.com', { family = false } = {}): AccountLink[] {
  return [
    { label: 'Account', href: `${origin}/account`, icon: 'account' },
    { label: 'Security', href: `${origin}/account/security`, icon: 'security' },
    { label: 'Apps', href: `${origin}/account/apps`, icon: 'apps' },
    ...(family ? [{ label: 'Family', href: `${origin}/account/family`, icon: 'family' as const }] : []),
    { label: 'Support', href: `${origin}/account/support`, icon: 'support' },
  ];
}

/**
 * The three colours of the addis mark's flag, in equal thirds clockwise from the top. The yellow is
 * `--ak-flag-yellow`: the flag's #fcdd09 in dark, a deeper gold in light, where the pale yellow vanished against
 * a cream page (Sami, 5 Dec).
 */
export const ADDIS_RING = 'conic-gradient(#078930 0deg 120deg, var(--ak-flag-yellow, #fcdd09) 120deg 240deg, #da121a 240deg 360deg)';

/** The first name: the name up to its first space. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/**
 * Draws who is signed in into a rendered AccountMenu (`root` is its element): which half shows, the
 * names, the email, the photo or initial in both places, and (given `signInHref`) where "Sign in" goes. Text and attributes only, never markup.
 * Self-contained and with no named inner functions, so its source text runs on its own in an inline
 * script (see `accountScript`).
 */
export function fillAccount(root: HTMLElement, who: AccountWho | null, signedIn: boolean = who !== null, signInHref?: string): void {
  root.dataset.account = signedIn ? 'signed-in' : 'signed-out';
  const signIn = root.querySelector<HTMLAnchorElement>('a.ak-account-signin');
  if (signIn && signInHref) signIn.setAttribute('href', signInHref);
  root.dataset.who = who ? 'shown' : 'none';
  if (!who) return;
  const pill = root.querySelector<HTMLElement>('.ak-account-pill');
  const named = pill?.dataset.labelNamed;
  if (pill && named) pill.setAttribute('aria-label', named.split('{name}').join(who.name));
  const name = root.querySelector('.ak-account-name');
  if (name) name.textContent = who.name;
  const first = root.querySelector('.ak-account-first');
  if (first) first.textContent = who.name.trim().split(/\s+/)[0] || who.name;
  const email = root.querySelector<HTMLElement>('.ak-account-email');
  if (email) { email.textContent = who.email ?? ''; email.hidden = !who.email; }
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('.ak-account-initial'))) { el.textContent = who.initial; el.hidden = Boolean(who.avatarUrl); }
  for (const img of Array.from(root.querySelectorAll<HTMLImageElement>('img.ak-account-photo'))) {
    if (who.avatarUrl) img.setAttribute('src', who.avatarUrl);
    else img.removeAttribute('src');
    img.hidden = !who.avatarUrl;
  }
}

/**
 * The inline script a pre-rendered page puts right after its AccountMenu, so the control is filled
 * before first paint. `read` is the source of an expression giving the page's AccountState (its own
 * strict cookie reader, called on document.cookie; with `signInHref` to send "Sign in" back to this exact
 * page and query). The script brings a `__name` that returns its
 * argument: Cloudflare's bundler (esbuild, keepNames) wraps functions in `__name(fn, "name")`, a helper
 * that exists only inside its bundle, and without it the script would throw. Any error leaves the
 * pre-rendered "Sign in" until React hydrates.
 */
export function accountScript(rootId: string, read: string): string {
  return `(function(){var __name=function(f){return f};var r=document.getElementById(${JSON.stringify(rootId)});if(!r)return;try{var s=(${read});(${fillAccount.toString()})(r,s.who,s.signedIn,s.signInHref)}catch(e){}})();`;
}
