import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { ArrowLeft } from "lucide-react";

interface LegalSection {
  id: string;
  title: string;
  body: string;
}

interface LegalDocumentProps {
  title: string;
  sections: readonly LegalSection[];
}

export function LegalDocument({ title, sections }: LegalDocumentProps) {
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
      <header className="rounded-2xl campus-grid border border-border px-5 pt-3 pb-6 text-text-primary sm:px-8 sm:pb-8">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" aria-label="Quay lại trang chủ" className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-campus-muted hover:text-text-primary">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay lại
          </Link>
          <BrandMark />
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-xs text-campus-muted sm:text-sm">
          Cập nhật lần cuối: <time dateTime="2026-12-03">03/12/2026</time>
        </p>
      </header>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <nav aria-label="Mục lục" className="rounded-2xl border border-border bg-surface-subtle px-3 py-2 md:sticky md:top-5">
          <p className="px-2 pt-2 text-xs font-semibold text-text-secondary">Mục lục</p>
          <ol>
            {sections.map(({ id, title }) => (
              <li key={id}>
                <a href={`#${id}`} className="flex min-h-11 items-center rounded-lg px-2 py-2 text-sm font-medium text-text-primary hover:bg-surface hover:text-primary">
                  {title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article aria-label={title} className="min-w-0 divide-y divide-border rounded-2xl border border-border bg-surface px-5 sm:px-7">
          {sections.map(({ id, title, body }) => (
            <section key={id} id={id} tabIndex={-1} className="scroll-mt-5 py-5 sm:py-6">
              <h2 className="text-base font-semibold text-text-primary sm:text-lg">{title}</h2>
              <p className="mt-2 max-w-prose text-sm leading-relaxed text-text-secondary sm:text-base sm:leading-relaxed">
                {body.split(/(UniMate)/g).map((part, index) =>
                  part === "UniMate" ? <strong key={index}>{part}</strong> : part
                )}
              </p>
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
