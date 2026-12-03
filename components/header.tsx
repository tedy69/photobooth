"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Aperture,
  ArrowUpRight,
  Camera,
  Check,
  Globe2,
  Images,
  LayoutTemplate,
  Menu,
  Monitor,
  Moon,
  Play,
  Sun,
} from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { getLanguageName, getSupportedLanguages } from "@/lib/i18n";
import { publicCopy } from "@/lib/translations/public";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Header() {
  const { language, setLanguage, copy, t } = useLanguage();
  const publicLabels = publicCopy[language];
  const { theme, setTheme } = useTheme();
  const [languageOpen, setLanguageOpen] = useState(false);
  const pathname = usePathname();
  const studio = pathname === "/studio" || pathname === "/gallery";
  const nav = [
    { href: "/studio", label: copy.studio, icon: Camera },
    {
      href: "/templates",
      label: publicLabels.templates,
      icon: LayoutTemplate,
    },
    { href: "/gallery", label: t.gallery, icon: Images },
    { href: "/demo", label: publicLabels.demo, icon: Play },
  ];
  return (
    <header className="app-header" data-compact={studio}>
      <a className="skip-link" href="#main-content">
        {copy.skip}
      </a>
      <div className="app-header-inner">
        <Link
          className="app-brand"
          href="/"
          aria-label="Photo Booth by Tedy Fazrin"
        >
          <span className="app-brand-mark">
            <Aperture aria-hidden="true" />
          </span>
          <span>Photobooth</span>
        </Link>
        <nav className="app-nav" aria-label={publicLabels.mainNav}>
          {nav.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              aria-current={pathname === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="app-header-actions">
          <CommandDialog
            trigger={
              <Button
                className="header-language size-[44px] min-[781px]:w-auto min-[781px]:px-3"
                variant="ghost"
                size="icon"
                aria-label={publicLabels.language}
              >
                <Globe2 aria-hidden="true" />
                <span className="uppercase">{language}</span>
              </Button>
            }
            open={languageOpen}
            onOpenChange={setLanguageOpen}
            title={publicLabels.language}
            closeLabel={copy.close}
            description={publicLabels.chooseLanguage}
          >
            <CommandInput placeholder={publicLabels.searchLanguages} />
            <CommandList>
              <CommandEmpty>{publicLabels.noLanguages}</CommandEmpty>
              {getSupportedLanguages().map((code) => (
                <CommandItem
                  key={code}
                  value={getLanguageName(code)}
                  keywords={[code]}
                  onSelect={() => {
                    setLanguage(code);
                    setLanguageOpen(false);
                  }}
                >
                  <span lang={code}>{getLanguageName(code)}</span>
                  {code === language && (
                    <Check className="ml-auto" aria-hidden="true" />
                  )}
                </CommandItem>
              ))}
            </CommandList>
          </CommandDialog>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                className="theme-control size-[44px]"
                size="icon"
                variant="ghost"
                aria-label={publicLabels.theme}
              >
                <Sun aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {[
                { name: publicLabels.light, value: "light", Icon: Sun },
                { name: publicLabels.dark, value: "dark", Icon: Moon },
                { name: publicLabels.system, value: "system", Icon: Monitor },
              ].map(({ name, value, Icon }) => (
                <DropdownMenuItem key={value} onSelect={() => setTheme(value)}>
                  <Icon aria-hidden="true" />
                  {name}
                  {theme === value && (
                    <Check className="ml-auto" aria-hidden="true" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {!studio && pathname !== "/" && (
            <Button className="hidden h-11 min-[781px]:inline-flex" asChild>
              <Link href="/studio" prefetch={false}>
                {publicLabels.openStudio} <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          )}
          <div className="mobile-nav">
            <Drawer>
              <DrawerTrigger asChild>
                <Button
                  className="size-[44px]"
                  size="icon"
                  variant="outline"
                  aria-label={publicLabels.menu}
                >
                  <Menu aria-hidden="true" />
                </Button>
              </DrawerTrigger>
              <DrawerContent className="pb-[env(safe-area-inset-bottom)]">
                <DrawerHeader>
                  <DrawerTitle>Photo Booth</DrawerTitle>
                </DrawerHeader>
                <nav
                  className="grid gap-1 p-4 pt-0"
                  aria-label={publicLabels.mobileNav}
                >
                  {nav.map(({ href, label, icon: Icon }) => (
                    <DrawerClose asChild key={href}>
                      <Link
                        className="mobile-nav-link"
                        href={href}
                        prefetch={false}
                      >
                        <Icon aria-hidden="true" /> {label}
                      </Link>
                    </DrawerClose>
                  ))}
                </nav>
              </DrawerContent>
            </Drawer>
          </div>
        </div>
      </div>
    </header>
  );
}
