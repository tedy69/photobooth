"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, Camera, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SUPPORTED_IMPORT_MIMES } from "@/lib/import-utils";
import { stageStudioIntent } from "@/lib/studio-intent";

export default function HeroActions() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="hero-actions">
        <Button
          className="hero-button h-12"
          onClick={() => {
            stageStudioIntent({ type: "camera" });
            router.push("/studio");
          }}
        >
          <Camera aria-hidden="true" /> Open camera
        </Button>
        <Button
          variant="outline"
          className="hero-button h-12"
          onClick={() => input.current?.click()}
        >
          <ImagePlus aria-hidden="true" /> Import photos
        </Button>
      </div>
      <input
        hidden
        ref={input}
        type="file"
        accept={SUPPORTED_IMPORT_MIMES.join(",")}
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
        Explore templates <ArrowDown aria-hidden="true" />
      </Link>
    </>
  );
}
