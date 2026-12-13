// Server-safe theme exports: no 'use client', so App Router layouts and server components
// can validate the `theme` cookie and render `<ThemeScript />` without pulling in client hooks.
import { themeBoot, themeFromCookie, type Theme } from './shared.js';

export { themeBoot, themeFromCookie, type Theme };

export type ThemeScriptProps = {
  /** Optional Content-Security-Policy nonce for the inline `<script>` tag. */
  nonce?: string;
};

/**
 * Inline `<script>` for `<head>` that applies the saved `theme` cookie (or the
 * system preference) to `<html data-theme>` and `color-scheme` before first paint.
 */
export function ThemeScript({ nonce }: ThemeScriptProps = {}) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeBoot }} />;
}
