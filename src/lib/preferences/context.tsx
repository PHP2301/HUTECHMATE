"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_LOCALE,
  DEFAULT_THEME,
  LOCALE_COOKIE,
  THEME_COOKIE,
  type Locale,
  type ThemeMode,
} from "./constants";

interface PreferencesContextValue {
  theme: ThemeMode;
  locale: Locale;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const PreferencesContext = React.createContext<PreferencesContextValue>({
  theme: DEFAULT_THEME,
  locale: DEFAULT_LOCALE,
  setTheme: () => {},
  toggleTheme: () => {},
  setLocale: () => {},
  toggleLocale: () => {},
});

function writePreferenceCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function PreferencesProvider({
  initialTheme,
  initialLocale,
  children,
}: {
  initialTheme: ThemeMode;
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [theme, setThemeState] = React.useState<ThemeMode>(initialTheme);
  const [locale, setLocaleState] = React.useState<Locale>(initialLocale);

  React.useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  }, [theme]);

  React.useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setTheme = React.useCallback((next: ThemeMode) => {
    setThemeState(next);
    writePreferenceCookie(THEME_COOKIE, next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
    }
  }, []);

  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const setLocale = React.useCallback(
    (next: Locale) => {
      if (next === locale) return;
      setLocaleState(next);
      writePreferenceCookie(LOCALE_COOKIE, next);
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
      }
      router.refresh();
    },
    [locale, router],
  );

  const toggleLocale = React.useCallback(() => {
    setLocale(locale === "vi" ? "en" : "vi");
  }, [locale, setLocale]);

  const value = React.useMemo(
    () => ({ theme, locale, setTheme, toggleTheme, setLocale, toggleLocale }),
    [theme, locale, setTheme, toggleTheme, setLocale, toggleLocale],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  return React.useContext(PreferencesContext);
}
