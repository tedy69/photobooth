"use client";

import { useEffect, useState } from "react";
import { Command as CommandIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { workspaceCopy } from "@/lib/translations/workspace";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

type CommandAction = { label: string; run: () => void; shortcut?: string };

export default function StudioCommands({
  actions,
}: {
  actions: CommandAction[];
}) {
  const { language, copy } = useLanguage();
  const labels = workspaceCopy[language];
  const [open, setOpen] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k")
        return;
      if (document.querySelector('[role="alertdialog"], dialog[open]')) return;
      event.preventDefault();
      setOpen((value) => !value);
      setShortcuts(false);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={labels.commandTitle}
        title={`${labels.commandTitle} (Ctrl/⌘ K)`}
        onClick={() => {
          setShortcuts(false);
          setOpen(true);
        }}
      >
        <CommandIcon aria-hidden="true" />
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={shortcuts ? labels.keyboard : labels.commandTitle}
        description={labels.commandHelp}
        closeLabel={copy.close}
      >
        {!shortcuts ? (
          <>
            <CommandInput placeholder={labels.commandSearch} />
            <CommandList>
              <CommandEmpty>{labels.commandEmpty}</CommandEmpty>
              <CommandGroup heading={copy.studio}>
                {actions.map(({ label, run, shortcut }) => (
                  <CommandItem
                    key={label}
                    onSelect={() => {
                      setOpen(false);
                      run();
                    }}
                  >
                    {label}
                    {shortcut && (
                      <kbd className="ml-auto text-xs text-muted-foreground">
                        {shortcut}
                      </kbd>
                    )}
                  </CommandItem>
                ))}
                <CommandItem onSelect={() => setShortcuts(true)}>
                  {labels.keyboard}
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </>
        ) : (
          <div className="p-5">
            <h2 className="mb-3 font-semibold">{labels.keyboard}</h2>
            <dl className="grid gap-2">
              <div className="flex justify-between gap-3">
                <dt>{labels.openCommand}</dt>
                <dd className="font-mono text-sm">Ctrl/⌘ K</dd>
              </div>
              {actions
                .filter((item) => item.shortcut)
                .map(({ label, shortcut }) => (
                  <div className="flex justify-between gap-3" key={label}>
                    <dt>{label}</dt>
                    <dd className="font-mono text-sm">{shortcut}</dd>
                  </div>
                ))}
              <div className="flex justify-between gap-3">
                <dt>{labels.cancelCommand}</dt>
                <dd className="font-mono text-sm">Esc</dd>
              </div>
            </dl>
          </div>
        )}
      </CommandDialog>
    </>
  );
}
