"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, Camera, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PHOTO_IMPORT_ACCEPT } from "@/lib/import-utils";
import { useLanguage } from "@/hooks/use-language";
import { publicCopy } from "@/lib/translations/public";
import { stageStudioIntent } from "@/lib/studio-intent";

export default function HeroActions() {
  const router = useRouter();
  const { language } = useLanguage();
  const copy = publicCopy[language];
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="hero-actions">
        <Button
          className="hero-button h-13"
          onClick={() => {
            stageStudioIntent({ type: "camera" });
            router.push("/studio");
          }}
        >
          <Camera aria-hidden="true" /> {copy.start}
        </Button>
        <Button
          variant="outline"
          className="hero-button h-13"
          onClick={() => input.current?.click()}
        >
          <ImagePlus aria-hidden="true" /> {copy.upload}
        </Button>
      </div>
      <input
        hidden
        ref={input}
        type="file"
        accept={PHOTO_IMPORT_ACCEPT}
        multiple
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!files.length) return;
          stageStudioIntent({ type: "import", files });
          router.push("/studio");
        }}
      />
      <Link className="hero-explore" href="/templates" prefetch={false}>
        {copy.explore} <ArrowUpRight aria-hidden="true" />
      </Link>
    </>
  );
}
