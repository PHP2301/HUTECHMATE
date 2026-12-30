import "server-only";
import { cookies } from "next/headers";
import {
  LOCALE_COOKIE,
  THEME_COOKIE,
  parseLocale,
  parseTheme,
  type Locale,
  type ThemeMode,
} from "./constants";

export async function getServerPreferences(): Promise<{ theme: ThemeMode; locale: Locale }> {
  try {
    const store = await cookies();
    return {
      theme: parseTheme(store.get(THEME_COOKIE)?.value),
      locale: parseLocale(store.get(LOCALE_COOKIE)?.value),
    };
  } catch {
    return { theme: "dark", locale: "vi" };
  }
}

export async function getServerLocale(): Promise<Locale> {
  const { locale } = await getServerPreferences();
  return locale;
}
