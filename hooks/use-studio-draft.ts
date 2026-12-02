"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearDraft,
  loadDraft,
  cleanupOrphanedAssets,
} from "@/storage/repositories";
import {
  persistWorkspace,
  type WorkspaceAssets,
  type WorkspaceSnapshot,
} from "@/storage/workspace";

export function useStudioDraft(
  id: string,
  snapshot: WorkspaceSnapshot,
  assets: WorkspaceAssets,
) {
  const [status, setStatus] = useState<
    "loading" | "ready" | "saving" | "saved" | "error"
  >("loading");
  const [candidate, setCandidate] = useState<WorkspaceSnapshot | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<WorkspaceSnapshot | null>(
    null,
  );
  const [initialized, setInitialized] = useState(false);
  const [retry, setRetry] = useState(0);
  const queue = useRef(Promise.resolve());
  const flush = useRef<(() => void) | null>(null);
  const generation = useRef(0);

  const enqueue = useCallback((operation: () => Promise<void>) => {
    const next = queue.current.then(operation);
    queue.current = next.catch(() => undefined);
    return next;
  }, []);

  useEffect(() => {
    let mounted = true;
    const version = generation.current;
    void loadDraft(id)
      .then((draft) => draft && assets.hydrate(draft))
      .then((restored) => {
        if (!mounted || version !== generation.current) return;
        setCandidate(restored ?? null);
        setInitialized(true);
        setStatus("ready");
      })
      .catch(() => {
        if (mounted && version === generation.current) setStatus("error");
      });
    return () => {
      mounted = false;
    };
  }, [id, assets, retry]);

  useEffect(() => {
    const pagehide = () => flush.current?.();
    window.addEventListener("pagehide", pagehide);
    return () => {
      window.removeEventListener("pagehide", pagehide);
      pagehide();
    };
  }, []);

  useEffect(() => {
    if (!initialized || candidate || snapshot.photos.length === 0) return;
    const version = generation.current;
    let submitted = false;
    const write = () => {
      if (submitted || version !== generation.current) return;
      submitted = true;
      setStatus("saving");
      void enqueue(() => persistWorkspace(id, snapshot, assets))
        .then(() => {
          if (version === generation.current) {
            setSavedSnapshot(snapshot);
            setStatus("saved");
          }
        })
        .catch(() => {
          if (version === generation.current) setStatus("error");
        });
    };
    const timer = window.setTimeout(write, 350);
    flush.current = write;
    return () => {
      window.clearTimeout(timer);
      flush.current = null;
    };
  }, [id, initialized, candidate, snapshot, assets, enqueue]);

  const accept = () => {
    setCandidate(null);
    setStatus("ready");
  };
  const discard = async () => {
    generation.current++;
    flush.current = null;
    try {
      await enqueue(() => clearDraft(id));
      setCandidate(null);
      setSavedSnapshot(null);
      setInitialized(true);
      setStatus("ready");
      void cleanupOrphanedAssets().catch(() => undefined);
    } catch {
      setStatus("error");
    }
  };
  const retryStorage = () => {
    if (initialized && snapshot.photos.length > 0 && !candidate) {
      setStatus("saving");
      void enqueue(() => persistWorkspace(id, snapshot, assets))
        .then(() => {
          setSavedSnapshot(snapshot);
          setStatus("saved");
        })
        .catch(() => setStatus("error"));
    } else if (!initialized) {
      setStatus("loading");
      setRetry((attempt) => attempt + 1);
    }
  };

  const pending =
    initialized &&
    !candidate &&
    snapshot.photos.length > 0 &&
    savedSnapshot !== snapshot;
  return {
    status: status !== "error" && pending ? "saving" : status,
    candidate,
    accept,
    discard,
    retryStorage,
  };
}
