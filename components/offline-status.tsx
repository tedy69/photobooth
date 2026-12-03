"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { workspaceCopy } from "@/lib/translations/workspace";

export default function OfflineStatus() {
  const { language } = useLanguage();
  const copy = workspaceCopy[language];
  const [online, setOnline] = useState(true);
  const [update, setUpdate] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    const syncConnection = () => setOnline(navigator.onLine);
    window.addEventListener("online", syncConnection);
    window.addEventListener("offline", syncConnection);
    const timer = window.setTimeout(syncConnection, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", syncConnection);
      window.removeEventListener("offline", syncConnection);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !navigator.serviceWorker)
      return;
    let disposed = false;
    let stopWatching: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      void navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          if (disposed) return;
          const showWaiting = () => {
            if (registration.waiting && navigator.serviceWorker.controller)
              setUpdate(registration.waiting);
          };
          let installing: ServiceWorker | null = null;
          const watchInstall = () => {
            installing?.removeEventListener("statechange", showWaiting);
            installing = registration.installing;
            installing?.addEventListener("statechange", showWaiting);
          };
          stopWatching = () => {
            registration.removeEventListener("updatefound", watchInstall);
            installing?.removeEventListener("statechange", showWaiting);
          };
          showWaiting();
          watchInstall();
          registration.addEventListener("updatefound", watchInstall);
        })
        .catch(() => undefined);
    }, 500);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      stopWatching?.();
    };
  }, []);

  if (online && !update) return null;
  return (
    <div className="feedback offline-status">
      {!online && (
        <p role="status">
          {copy.offline}
        </p>
      )}
      {online && update && (
        <>
          <p>{copy.update}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              navigator.serviceWorker.addEventListener(
                "controllerchange",
                () => window.location.reload(),
                { once: true },
              );
              update.postMessage("activate-update");
            }}
          >
            {copy.reload}
          </Button>
        </>
      )}
    </div>
  );
}
