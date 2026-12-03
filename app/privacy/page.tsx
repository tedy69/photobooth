"use client";
import Link from "next/link";
import { useLanguage } from "@/hooks/use-language";
import { privacyCopy } from "@/lib/privacy-copy";
import { publicCopy } from "@/lib/translations/public";
import { message } from "@/lib/translations/locale";
export default function PrivacyPage() {
  const { language, t } = useLanguage();
  const headings = [
    t.privacyInfoUse,
    t.privacyDataStorage,
    t.privacyInfoCollection,
    t.privacyThirdParty,
    t.privacyUserRights,
  ];
  return (
    <article className="document-page">
      <Link className="back-link" href="/">
        {t.backToPhotoBooth}
      </Link>
      <h1>{t.privacyPolicy}</h1>
      <p className="document-intro">
        {message(t.privacyLastUpdated, {
          date: new Intl.DateTimeFormat(language, {
            dateStyle: "long",
            timeZone: "Asia/Jakarta",
          }).format(new Date("2026-12-03T00:00:00+07:00")),
        })}
      </p>
      <div className="prose">
        {privacyCopy[language].map((paragraph, i) => (
          <section key={i}>
            <h2>{headings[i]}</h2>
            <p>{paragraph}</p>
            {i === 1 && <p>{publicCopy[language].modelPrivacy}</p>}
          </section>
        ))}
      </div>
    </article>
  );
}
