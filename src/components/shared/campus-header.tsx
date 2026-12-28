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
    <header className="flex flex-wrap items-center gap-3 pb-1 text-text-primary sm:gap-4">
      <Icon aria-hidden className="size-5 shrink-0 text-primary lg:hidden" strokeWidth={1.5} />
      <div className="min-w-0 flex-1 basis-24">
        <h1 className="wrap-anywhere text-balance text-xl leading-snug font-semibold tracking-[-.04em] sm:text-2xl">
          {title}
        </h1>
        <p className="mt-1 hidden text-sm text-text-secondary sm:block">{detail}</p>
      </div>
      {children && (
        <div className="flex max-w-full flex-wrap items-center gap-2 max-sm:[&_a]:px-2.5 max-sm:[&_a]:text-xs">
          {children}
        </div>
      )}
    </header>
  );
}
