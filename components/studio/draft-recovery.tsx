"use client";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { getStudioActions } from "@/lib/studio-copy";

export default function DraftRecovery({
  candidate,
  unavailable,
  disabled,
  onResume,
  onDiscard,
  onRetry,
}: {
  candidate: boolean;
  unavailable: boolean;
  disabled: boolean;
  onResume: () => void;
  onDiscard: () => void;
  onRetry: () => void;
}) {
  const { copy, language } = useLanguage();
  const actions = getStudioActions(language);
  if (unavailable) {
    return (
      <div className="feedback error draft-recovery" role="alert">
        <p>
          Draft recovery is unavailable. Download your work before leaving this
          page.
        </p>
        <Button variant="outline" className="h-11" onClick={onRetry}>
          {copy.storageRetry}
        </Button>
      </div>
    );
  }
  if (!candidate) return null;
  return (
    <div className="feedback draft-recovery">
      <p>{actions.unfinished}</p>
      <div className="action-row">
        <Button className="h-11" disabled={disabled} onClick={onResume}>
          {actions.resumeDraft}
        </Button>
        <Button variant="ghost" className="h-11" onClick={onDiscard}>
          {actions.discardDraft}
        </Button>
      </div>
    </div>
  );
}
