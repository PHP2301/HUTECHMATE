"use client";

import * as React from "react";
import { Languages, Moon, Sun } from "lucide-react";
import { usePreferences } from "@/lib/preferences/context";
import { getMessages } from "@/lib/preferences/dictionary";
import { cn } from "@/lib/utils/cn";

export interface PreferenceControlsProps {
  className?: string;
  compact?: boolean;
}

export function PreferenceControls({ className, compact = false }: PreferenceControlsProps) {
  const { theme, locale, toggleTheme, toggleLocale } = usePreferences();
  const t = getMessages(locale);

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <button
        type="button"
        data-testid="locale-toggle"
        onClick={toggleLocale}
        aria-label={t.common.switchLanguage}
        title={t.common.switchLanguage}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-surface text-xs font-semibold tracking-wide text-text-primary transition-colors hover:border-primary/60 hover:bg-surface-subtle hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          compact ? "h-10 px-2 sm:h-9 sm:px-2.5" : "min-h-10 px-3 sm:min-h-9",
        )}
      >
        <Languages className="hidden size-3.5 shrink-0 text-primary sm:block" aria-hidden="true" />
        <span className={locale === "vi" ? "font-bold text-primary" : "text-text-secondary"}>VI</span>
        <span aria-hidden="true" className="text-text-secondary">/</span>
        <span className={locale === "en" ? "font-bold text-primary" : "text-text-secondary"}>EN</span>
      </button>

      <button
        type="button"
        data-testid="theme-toggle"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? t.common.switchToLight : t.common.switchToDark}
        title={theme === "dark" ? t.common.switchToLight : t.common.switchToDark}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-text-primary transition-colors hover:border-primary/60 hover:bg-surface-subtle hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          compact ? "size-10 sm:size-9" : "min-h-10 min-w-10 sm:min-h-9 sm:min-w-9",
        )}
      >
        {theme === "dark" ? (
          <Sun className="size-4 shrink-0" aria-hidden="true" />
        ) : (
          <Moon className="size-4 shrink-0" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

export function AppearanceSettingsCard() {
  const { theme, locale, setTheme, setLocale } = usePreferences();
  const t = getMessages(locale);

  return (
    <section
      aria-labelledby="heading-appearance"
      className="space-y-4 rounded-2xl border border-border bg-surface p-4 text-text-primary sm:p-5"
    >
      <div>
        <h2 id="heading-appearance" className="text-base font-semibold text-text-primary">
          {t.settings.appearanceTitle}
        </h2>
        <p className="mt-0.5 text-xs text-text-secondary">{t.settings.appearanceDesc}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-text-secondary">{t.settings.themeLabel}</p>
          <div role="group" aria-label={t.settings.themeLabel} className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors",
                theme === "dark"
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-border bg-bg/50 text-text-secondary hover:border-border-strong hover:text-text-primary",
              )}
            >
              <Moon className="size-4" aria-hidden="true" />
              <span>{t.common.darkMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors",
                theme === "light"
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-border bg-bg/50 text-text-secondary hover:border-border-strong hover:text-text-primary",
              )}
            >
              <Sun className="size-4" aria-hidden="true" />
              <span>{t.common.lightMode}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-text-secondary">{t.settings.languageLabel}</p>
          <div role="group" aria-label={t.settings.languageLabel} className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLocale("vi")}
              aria-pressed={locale === "vi"}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors",
                locale === "vi"
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-border bg-bg/50 text-text-secondary hover:border-border-strong hover:text-text-primary",
              )}
            >
              <span>Tiếng Việt</span>
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              aria-pressed={locale === "en"}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors",
                locale === "en"
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-border bg-bg/50 text-text-secondary hover:border-border-strong hover:text-text-primary",
              )}
            >
              <span>English</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
