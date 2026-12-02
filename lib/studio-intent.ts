"use client";

type StudioIntent = { type: "camera" } | { type: "import"; files: File[] };
let pending: StudioIntent | undefined;

export function stageStudioIntent(intent: StudioIntent) {
  pending = intent;
}

export function consumeStudioIntent() {
  const intent = pending;
  pending = undefined;
  return intent;
}
