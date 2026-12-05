'use client';
// The account control every Addis app shows top right (Sami, 5 Dec: the standard account component).
// Signed out: a plain "Sign in" button. Signed in: a pill with the photo (or initial) in a ring and the
// first name, which opens a small menu: the photo again with a pencil to change it, the name and email,
// the app's account links, then "Sign out". Escape, a click outside, or focus leaving closes it.
//
// Two ways to use it:
// - An app that knows who is signed in when it renders (account.addis.gg, staff) passes `who`.
// - A pre-rendered site (addis.gg, heyava.ca) renders it with `who={null}` and fills it before first paint
//   with `fillAccount`, from an inline script right after it and again once React has hydrated. React then
//   never draws the name or photo itself, so hydration has nothing to disagree with: every text node it
//   could disagree on holds one placeholder character and carries suppressHydrationWarning.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** Who is signed in, as the control shows them. */
export type AccountWho = {
  name: string;
  /** One character, shown when there is no photo. */
  initial: string;
  /** An https URL without credentials. */
  avatarUrl?: string;
  email?: string;
};

export type AccountIcon = 'account' | 'security' | 'apps' | 'support' | 'family';

export type AccountLink = { label: string; href: string; icon?: AccountIcon };

/** The words the control shows, for an app that translates them. */
export type AccountLabels = { signIn: string; signOut: string; menu: string; changePicture: string };

export const ACCOUNT_LABELS: AccountLabels = { signIn: 'Sign in', signOut: 'Sign out', menu: 'Your account', changePicture: 'Change your picture' };

/**
 * account.addis.gg's sections for every Addis account (addiscorp/account lib/account-paths.ts, without
 * the staff-only ones), in its order and words. Titles only: short labels translate cleanly.
 */
export function accountLinks(origin = 'https://account.addis.gg', { family = false } = {}): AccountLink[] {
  return [
    { label: 'Account', href: `${origin}/account`, icon: 'account' },
    { label: 'Security', href: `${origin}/account/security`, icon: 'security' },
    { label: 'Apps', href: `${origin}/account/apps`, icon: 'apps' },
    ...(family ? [{ label: 'Family', href: `${origin}/account/family`, icon: 'family' as const }] : []),
    { label: 'Support', href: `${origin}/account/support`, icon: 'support' },
  ];
}

/** The three colours of the addis mark's flag, in equal thirds clockwise from the top. */
export const ADDIS_RING = 'conic-gradient(#078930 0deg 120deg, #fcdd09 120deg 240deg, #da121a 240deg 360deg)';

export type AccountMenuProps = {
  /** Who is signed in; null for a visitor, or for a pre-rendered page that `fillAccount` fills. */
  who: AccountWho | null;
  /** Where "Sign in" goes: the app's own sign-in, which comes back signed in. */
  signInHref: string;
  /** "Sign out": a POST to `action` (a website), or `onSelect` (a desktop app). */
  signOut: { action: string } | { onSelect: () => void };
  /** The menu's links. Default: account.addis.gg's sections. */
  links?: AccountLink[];
  /** Where the pencil on the photo goes. Default: the Avatar section of account.addis.gg. */
  pictureHref?: string;
  /** The ring around the photo: any CSS background (a colour or a gradient). Default: the addis flag. */
  ring?: string;
  /** Beside the pill: the app's main action ("Dashboard"), signed in only. */
  action?: ReactNode;
  labels?: Partial<AccountLabels>;
  /** The root's id, for `fillAccount` to find it. */
  id?: string;
};

/** A no-break space: the text node `fillAccount` replaces. */
const PLACEHOLDER = ' ';

/** The menu links' icons: 24-unit line drawings in the text's colour. Decorative: the label says what it is. */
const ICONS: Record<AccountIcon | 'edit', ReactNode> = {
  edit: <><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></>,
  account: <><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  security: <><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></>,
  apps: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  support: <><circle cx="12" cy="12" r="8.5" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4" /><path d="M12 16.8v.2" /></>,
  family: <><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="10" r="2.4" /><path d="M3.5 19c.9-3.2 3-5 5.5-5s4.6 1.8 5.5 5" /><path d="M14.5 15.2c.8-.8 1.6-1.2 2.5-1.2 2 0 3.4 1.6 4 5" /></>,
};

function Icon({ name }: { name: AccountIcon | 'edit' }) {
  return (
    <svg className="ak-account-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/** The first name: the name up to its first space. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/**
 * Draws `who` into a rendered AccountMenu (`root` is its element): which half shows, the names, the
 * email, and the photo or initial in both places. Text and attributes only, never markup. Self-contained,
 * so a pre-rendered site can put its source text in an inline script.
 */
export function fillAccount(root: HTMLElement, who: { name: string; initial: string; avatarUrl?: string; email?: string } | null, signedIn: boolean = who !== null): void {
  root.dataset.account = signedIn ? 'signed-in' : 'signed-out';
  root.dataset.who = who ? 'shown' : 'none';
  if (!who) return;
  const text = (selector: string, value: string) => { const el = root.querySelector(selector); if (el) el.textContent = value; };
  text('.ak-account-name', who.name);
  text('.ak-account-first', who.name.trim().split(/\s+/)[0] || who.name);
  const email = root.querySelector<HTMLElement>('.ak-account-email');
  if (email) { email.textContent = who.email ?? ''; email.hidden = !who.email; }
  root.querySelectorAll<HTMLElement>('.ak-account-initial').forEach((el) => { el.textContent = who.initial; el.hidden = Boolean(who.avatarUrl); });
  root.querySelectorAll<HTMLImageElement>('img.ak-account-photo').forEach((img) => {
    if (who.avatarUrl) img.setAttribute('src', who.avatarUrl);
    else img.removeAttribute('src');
    img.hidden = !who.avatarUrl;
  });
}

/** The photo (or initial) in its ring, at one size. */
function Photo({ who, size }: { who: AccountWho | null; size: number }) {
  return (
    <span className="ak-account-ring">
      <img className="ak-account-photo" alt="" width={size} height={size} referrerPolicy="no-referrer" src={who?.avatarUrl} hidden={!who?.avatarUrl} suppressHydrationWarning />
      <span className="ak-account-initial" aria-hidden="true" hidden={Boolean(who?.avatarUrl)} suppressHydrationWarning>{who?.initial ?? PLACEHOLDER}</span>
    </span>
  );
}

export function AccountMenu({ who, signInHref, signOut, links = accountLinks(), pictureHref = 'https://account.addis.gg/account#avatar', ring = ADDIS_RING, action, labels, id }: AccountMenuProps) {
  const words = { ...ACCOUNT_LABELS, ...labels };
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  const menuId = `${id ?? 'ak-account'}-menu`;
  return (
    <div id={id} className="ak-account" data-account={who ? 'signed-in' : 'signed-out'} data-who={who ? 'shown' : 'none'} ref={root}
      style={{ '--ak-account-ring': ring } as CSSProperties} suppressHydrationWarning>
      <a className="ak-account-signin" href={signInHref} suppressHydrationWarning>{words.signIn}</a>
      <span className="ak-account-in">
        <button ref={button} type="button" className="ak-account-pill" aria-label={words.menu} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen((o) => !o)}>
          <Photo who={who} size={28} />
          <span className="ak-account-first" aria-hidden="true" suppressHydrationWarning>{who ? firstName(who.name) : PLACEHOLDER}</span>
        </button>
        {action}
        <div id={menuId} className="ak-account-menu" hidden={!open}>
          <div className="ak-account-head">
            <span className="ak-account-frame">
              <Photo who={who} size={48} />
              <a className="ak-account-edit" href={pictureHref} aria-label={words.changePicture} title={words.changePicture}><Icon name="edit" /></a>
            </span>
            <strong className="ak-account-name" suppressHydrationWarning>{who?.name ?? PLACEHOLDER}</strong>
            <span className="ak-account-email" hidden={!who?.email} suppressHydrationWarning>{who?.email ?? PLACEHOLDER}</span>
          </div>
          <div className="ak-account-links">
            {links.map((l) => <a key={l.href} href={l.href}>{l.icon ? <Icon name={l.icon} /> : null}{l.label}</a>)}
          </div>
          {'action' in signOut ? (
            <form className="ak-account-out" action={signOut.action} method="post">
              <button type="submit" className="ak-account-signout">{words.signOut}</button>
            </form>
          ) : (
            <div className="ak-account-out">
              <button type="button" className="ak-account-signout" onClick={() => { setOpen(false); signOut.onSelect(); }}>{words.signOut}</button>
            </div>
          )}
        </div>
      </span>
      {/* Signed in, but who it is can't be shown (a pre-rendered page's cookie was missing or refused): no
          pill, so a plain Sign out. */}
      {'action' in signOut ? (
        <form className="ak-account-bare" action={signOut.action} method="post"><button type="submit" className="ak-account-signin">{words.signOut}</button></form>
      ) : (
        <span className="ak-account-bare"><button type="button" className="ak-account-signin" onClick={signOut.onSelect}>{words.signOut}</button></span>
      )}
    </div>
  );
}
