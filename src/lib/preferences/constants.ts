export type ThemeMode = "dark" | "light";
export type Locale = "vi" | "en";

export const THEME_COOKIE = "unimate_theme";
export const LOCALE_COOKIE = "unimate_locale";

export const DEFAULT_THEME: ThemeMode = "dark";
export const DEFAULT_LOCALE: Locale = "vi";

export function parseTheme(raw: string | null | undefined): ThemeMode {
  return raw === "light" ? "light" : "dark";
}

export function parseLocale(raw: string | null | undefined): Locale {
  return raw === "en" ? "en" : "vi";
}
