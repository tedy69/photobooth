"use client";

import { useEffect, useState } from "react";
import { Command as CommandIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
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
        aria-label="Commands"
        title="Commands (Ctrl/⌘ K)"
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
        title={shortcuts ? "Keyboard shortcuts" : "Studio commands"}
      >
        {!shortcuts ? (
          <>
            <CommandInput placeholder="Search studio commands" />
            <CommandList>
              <CommandEmpty>No commands found.</CommandEmpty>
              <CommandGroup heading="Studio">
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
                  Keyboard shortcuts
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </>
        ) : (
          <div className="p-5">
            <h2 className="mb-3 font-semibold">Keyboard shortcuts</h2>
            <dl className="grid gap-2">
              <div className="flex justify-between gap-3">
                <dt>Open commands</dt>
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
                <dt>Dismiss dialog or cancel capture</dt>
                <dd className="font-mono text-sm">Esc</dd>
              </div>
            </dl>
          </div>
        )}
      </CommandDialog>
    </>
  );
}
