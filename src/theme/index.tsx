'use client';
// Light, dark, or the system's: a `theme` cookie wins, else the system.
import { useCallback, useEffect, useState } from 'react';
import { themeFromCookie, type Theme } from './shared.js';

export type { Theme } from './shared.js';

const COOKIE = 'theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readDomTheme(): Theme | null {
  if (typeof document === 'undefined') return null;
  return themeFromCookie(document.documentElement.dataset.theme);
}

function readCookieTheme(): Theme | null {
  if (typeof document === 'undefined') return null;
  try {
    const match = document.cookie.match(/(?:^|;\s*)theme=(light|dark)(?:;|$)/);
    return match ? (match[1] as Theme) : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  if (typeof matchMedia !== 'function') return 'light';
  return matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

function resolveCurrentTheme(): Theme {
  return readDomTheme() ?? readCookieTheme() ?? systemTheme();
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

function writeCookieTheme(theme: Theme): void {
  try {
    const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  } catch {
    // The selected theme still applies for this page when cookies are blocked.
  }
}

export type UseThemeResult = {
  /** Active theme (`'light' | 'dark'`) once mounted, or `null` before hydration. */
  theme: Theme | null;
  /** Resolved active theme (`'light' | 'dark'`) once mounted, or `null` before hydration. */
  resolvedTheme: Theme | null;
  /** Persist a `'light'` or `'dark'` choice in the `theme` cookie and sync `<html>`. */
  setTheme: (next: Theme) => void;
  /** Flip between `'light'` and `'dark'`, persisting the `theme` cookie and syncing `<html>`. */
  toggleTheme: () => void;
};

/**
 * Observe and update the page's light/dark theme (`<html data-theme>` and `theme` cookie).
 * Returns `null` during SSR / before mount so client components hydrate without mismatch,
 * then follows `<html data-theme>` mutations and system `prefers-color-scheme` changes.
 */
export function useTheme(): UseThemeResult {
  const [theme, setThemeState] = useState<Theme | null>(null);

  useEffect(() => {
    const domTheme = readDomTheme();
    const cookieTheme = readCookieTheme();
    const initial = domTheme ?? cookieTheme ?? systemTheme();
    if (domTheme !== null) {
      if (document.documentElement.style.colorScheme !== domTheme) {
        document.documentElement.style.colorScheme = domTheme;
      }
    } else if (cookieTheme !== null) {
      applyTheme(cookieTheme);
    }
    setThemeState(initial);

    const root = document.documentElement;
    // Every toggle and consumer on the page follows <html data-theme>, whoever changed it:
    // an app can show one switch in its header and another in the account menu, plus themed icons.
    const observer = typeof MutationObserver === 'function'
      ? new MutationObserver(() => {
          setThemeState(resolveCurrentTheme());
        })
      : null;
    observer?.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

    const media = typeof matchMedia === 'function' ? matchMedia(DARK_QUERY) : null;
    const onMediaChange = () => {
      if (readCookieTheme() !== null) return;
      const next = systemTheme();
      if (readDomTheme() !== null) applyTheme(next);
      setThemeState(next);
    };
    media?.addEventListener?.('change', onMediaChange);

    return () => {
      media?.removeEventListener?.('change', onMediaChange);
      observer?.disconnect();
    };
  }, []);

  const setTheme = useCallback((next: Theme) => {
    if (themeFromCookie(next) === null) return;
    writeCookieTheme(next);
    applyTheme(next);
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const current = resolveCurrentTheme();
    setTheme(current === 'dark' ? 'light' : 'dark');
  }, [setTheme]);

  return { theme, resolvedTheme: theme, setTheme, toggleTheme };
}

/** The light/dark switch; remembers the choice in the `theme` cookie. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      className="ak-theme-toggle"
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={dark}
      onClick={toggleTheme}
    >
      <svg className="ak-moon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z" /></svg>
      <svg className="ak-sun" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></svg>
    </button>
  );
}
