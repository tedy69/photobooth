"use client";

import { ShieldCheck } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { publicCopy } from "@/lib/translations/public";

export function LandingHeadline() {
  const { language } = useLanguage();
  const copy = publicCopy[language];
  return (
    <>
      <h1 id="landing-title">
        {copy.heroFirst}
        <br />
        <span>{copy.heroSecond}</span>
      </h1>
      <p>{copy.heroIntro}</p>
    </>
  );
}

export function LandingPrivacyNote() {
  const { language } = useLanguage();
  return (
    <p className="hero-privacy">
      <ShieldCheck aria-hidden="true" /> {publicCopy[language].local}
    </p>
  );
}
