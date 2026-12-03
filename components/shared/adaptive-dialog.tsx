"use client";

import { X } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

export function AdaptiveDialog({
  title,
  description,
  open,
  onOpenChange,
  trigger,
  children,
  className,
}: {
  title: string;
  description: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactElement;
  children: ReactNode;
  className?: string;
}) {
  const mobile = useMediaQuery("(max-width: 767px)");
  const { copy } = useLanguage();
  if (mobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        {trigger && <DrawerTrigger asChild>{trigger}</DrawerTrigger>}
        <DrawerContent
          className={cn("z-[70] pb-[env(safe-area-inset-bottom)]", className)}
        >
          <DrawerHeader className="relative pr-14 text-left">
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
            <DrawerClose asChild>
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-3 size-11"
                aria-label={copy.close}
              >
                <X aria-hidden="true" />
              </Button>
            </DrawerClose>
          </DrawerHeader>
          <div className="min-h-0 overflow-y-auto px-4 pb-5" data-vaul-no-drag>
            {children}
          </div>
        </DrawerContent>
      </Drawer>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        closeLabel={copy.close}
        className={cn("max-h-[90dvh] overflow-y-auto sm:max-w-2xl", className)}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
