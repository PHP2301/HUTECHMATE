import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function CampusHeader({
  title,
  detail,
  icon: Icon,
  children,
}: {
  title: string;
  detail: string;
  icon: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <header className="campus-grid flex flex-wrap items-center gap-3 rounded-2xl p-4 text-white sm:gap-5 sm:p-6 [&_a]:rounded-full [&_button]:rounded-full">
      <Icon aria-hidden className="hidden size-7 shrink-0 text-pink-200 sm:block" strokeWidth={1.5} />
      <div className="min-w-0 flex-1 basis-24">
        <h1 className="wrap-anywhere text-balance text-xl leading-snug font-semibold tracking-[-.04em] sm:text-[28px]">
          {title}
        </h1>
        <p className="mt-1 hidden text-sm text-zinc-300 sm:block">{detail}</p>
      </div>
      {children && (
        <div className="flex max-w-full flex-wrap items-center gap-2 max-sm:[&_a]:px-2.5 max-sm:[&_a]:text-xs">
          {children}
        </div>
      )}
    </header>
  );
}
