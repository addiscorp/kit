// Shared, server-safe theme primitives: no 'use client', no React dependency.
// Server components and client modules both build on these.

export type Theme = 'light' | 'dark';

/** Validate a `theme` cookie value without accepting arbitrary strings. */
export function themeFromCookie(value: string | null | undefined): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/**
 * Runs before paint (put it in an inline `<script>` in `<head>`, or render `<ThemeScript />`)
 * so the page never flashes the wrong theme: sets `<html data-theme>` and `color-scheme`.
 */
export const themeBoot = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)theme=(light|dark)(?:;|$)/);var t=m?m[1]:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;}catch(e){}})()`;
