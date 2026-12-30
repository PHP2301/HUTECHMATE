import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { PreferenceControls } from "@/components/shared/preference-controls";
import { ArrowRight, ArrowUpRight, CodeXml, LibraryBig } from "lucide-react";
import { getVerifiedUser } from "@/lib/auth/session";
import { getServerLocale } from "@/lib/preferences/server";
import { getMessages } from "@/lib/preferences/dictionary";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import styles from "./landing.module.css";

const subjectCodes = ["KHMT", "KTPM", "CNTT", "ATTT"] as const;

const destinationHrefs = [
  "/projects",
  "/recruitment",
  "/resources",
  "/events",
  "/courses",
  "/my-groups",
  "/help",
] as const;

function Illustration({
  index,
  labels,
}: {
  index: number;
  labels: ReturnType<typeof getMessages>["landing"];
}) {
  return (
    <div className={styles.demo} aria-hidden>
      {index === 0 && (
        <div className={styles.sample}>
          <div>
            <small>{labels.demoSampleLabel}</small>
            <em>{labels.demoMatchScore}</em>
          </div>
          <div>
            <i>LT</i>
            <div>
              <b>{labels.demoTeamTitle}</b>
              <br />
              <small>{labels.demoTeamNeed}</small>
            </div>
          </div>
          <footer>
            <span>React</span>
            <span>TypeScript</span>
            <span>CMP436</span>
          </footer>
        </div>
      )}
      {index === 1 && (
        <code>
          <small>{labels.demoCodeComment}</small>
          <br />
          const <strong>team</strong> = {"{"}
          <br /> &nbsp; course: <span>&quot;CMP436&quot;</span>,<br /> &nbsp; role:{" "}
          <span>&quot;UI/UX&quot;</span>
          <br />
          {"}"}
          <br />
          <strong>connect</strong>(team)
        </code>
      )}
      {index === 2 && (
        <>
          <div className={styles.line}>
            <LibraryBig size={16} /> CMP175 · React
          </div>
          <div className={styles.line}>
            <CodeXml size={16} /> COS122 · PostgreSQL
          </div>
        </>
      )}
      {index === 3 && (
        <>
          <div className={styles.event}>
            <div>
              <em>{labels.demoEventWorkshop}</em>
              <small>{labels.demoEventExample}</small>
            </div>
            {labels.demoEventTitle1}
          </div>
          <div className={styles.event}>
            <div>
              <em>{labels.demoEventDeadline}</em>
              <small>CMP436</small>
            </div>
            {labels.demoEventTitle2}
          </div>
        </>
      )}
    </div>
  );
}

export default async function HomePage() {
  const [user, client, locale] = await Promise.all([
    getVerifiedUser(),
    createSupabaseServerClient(),
    getServerLocale(),
  ]);
  const t = getMessages(locale);
  const majors = await client
    ?.from("majors")
    .select("id,code")
    .eq("is_active", true)
    .in("code", [...subjectCodes]);

  const actions = (
    <div className={styles.actions}>
      <Link href={user ? "/dashboard" : "/login"}>
        {user ? t.common.dashboard : t.common.signIn} <ArrowRight size={20} aria-hidden />
      </Link>
      <Link href={user ? "/projects" : "/register"}>
        {user ? t.landing.ctaFindGroups : t.landing.ctaCreateAccount}
      </Link>
    </div>
  );

  return (
    <div className={styles.landing}>
      <header className={styles.top}>
        <BrandMark />
        <PreferenceControls compact />
      </header>
      <main>
        <section className={styles.intro} aria-labelledby="welcome">
          <h1 id="welcome">
            {t.landing.heroLine1} <span>{t.landing.heroLine2}</span>
          </h1>
          <p>
            {t.landing.heroDescLine1}
            <br className="hidden sm:block" /> {t.landing.heroDescLine2}
          </p>
          {actions}
          <div className={styles.subjects}>
            <p>{t.landing.forMajors}</p>
            <ul>
              {subjectCodes.map((code) => {
                const title = t.landing.majors[code];
                const major = majors?.data?.find((m) => m.code === code);
                return (
                  <li key={code}>
                    {major ? <Link href={"/projects?majorId=" + major.id}>{title}</Link> : title}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        <section className={styles.features} aria-labelledby="discover">
          <h2 id="discover">{t.landing.featuresHeading}</h2>
          <p>
            {t.landing.featuresDescBefore}
            <strong>UniMate</strong>
            {t.landing.featuresDescAfter}
          </p>
          <nav className={styles.showcase} aria-label="Khám phá UniMate">
            {destinationHrefs.slice(0, 4).map((href, index) => {
              const dest = t.landing.destinations[index]!;
              return (
                <Link key={href} href={href}>
                  <div>
                    <h3>
                      {dest.label}
                      <ArrowUpRight size={18} aria-hidden />
                    </h3>
                    <p>{dest.detail}</p>
                  </div>
                  <Illustration index={index} labels={t.landing} />
                </Link>
              );
            })}
          </nav>
          <nav className={styles.more} aria-label="Học tập và hỗ trợ">
            {destinationHrefs.slice(4).map((href, index) => {
              const dest = t.landing.destinations[index + 4]!;
              return (
                <Link href={href} key={href}>
                  <small>{t.landing.moreTags[index]}</small>
                  <h3>{dest.label}</h3>
                  <p>{dest.detail}</p>
                </Link>
              );
            })}
          </nav>
          <div className={styles.ready}>
            <h2>{t.landing.readyTitle}</h2>
            <p>{user ? t.landing.readyDescAuthed : t.landing.readyDescGuest}</p>
            {actions}
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <strong>UniMate</strong>
        <p>{t.landing.disclaimer}</p>
        <nav aria-label="Liên kết pháp lý">
          <Link href="/privacy">{t.common.privacyShort}</Link>
          <Link href="/terms">{t.common.termsOfUse}</Link>
        </nav>
      </footer>
    </div>
  );
}
