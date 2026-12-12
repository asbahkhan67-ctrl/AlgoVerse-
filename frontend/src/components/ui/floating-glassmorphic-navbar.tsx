"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LogOut, Moon, Sun, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ThemeMode } from "@/store/useThemeStore";

// Adapted from 21st.dev Day 1 Pull 1 (id: 45733)
// https://21st.dev/@themeocean/components/floating-glassmorphic-navbar-with-morphing-pill-indicator

export interface NavItem {
  label: string;
  href: string;
}

export interface FloatingGlassNavbarProps {
  brandName: string;
  brandIcon?: ReactNode;
  navItems: NavItem[];
  ctaLabel: string;
  onCtaClick: () => void;
  secondaryLabel?: string;
  onSecondaryClick?: () => void;
  userName?: string | null;
  onLogout?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  brandHref?: string;
  activeHref?: string;
  defaultActiveHref?: string;
  onNavigate?: (href: string) => void;
  trackSections?: boolean;
  position?: "fixed" | "sticky" | "absolute" | "static";
  className?: string;
}

interface NavLinksProps {
  items: NavItem[];
  active: string;
  hovered: string | null;
  layoutId: string;
  vertical?: boolean;
  isLight?: boolean;
  reduceMotion: boolean;
  onHover: (href: string | null) => void;
  onSelect: (href: string) => void;
}

const POSITION: Record<NonNullable<FloatingGlassNavbarProps["position"]>, string> = {
  fixed: "fixed inset-x-0 top-3 sm:top-4",
  sticky: "sticky top-3 sm:top-4",
  absolute: "absolute inset-x-0 top-3 sm:top-4",
  static: "relative mt-3",
};

const SPRING = { type: "spring", stiffness: 440, damping: 36, mass: 0.75 } as const;

function NavLinks({
  items,
  active,
  hovered,
  layoutId,
  vertical = false,
  isLight = false,
  reduceMotion,
  onHover,
  onSelect,
}: NavLinksProps) {
  const highlighted = hovered ?? active;

  return (
    <ul role="list" className={cn("flex", vertical ? "flex-col gap-1" : "items-center gap-1")}>
      {items.map((item) => {
        const isActive = item.href === active;
        const isHighlighted = item.href === highlighted;
        const isHash = item.href.startsWith("#");

        const linkContent = (
          <>
            {isHighlighted && (
              <motion.span
                layout="position"
                layoutId={layoutId}
                aria-hidden="true"
                transition={reduceMotion ? { duration: 0 } : SPRING}
                className={cn(
                  "absolute inset-0 -z-10 rounded-full border",
                  isLight
                    ? "border-slate-900/10 bg-white shadow-sm"
                    : "border-white/10 bg-[#171b22]"
                )}
              />
            )}
            {item.label}
          </>
        );

        const sharedProps = {
          "aria-current": isActive ? ("page" as const) : undefined,
          onClick: () => onSelect(item.href),
          onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && onHover(item.href),
          onPointerLeave: () => onHover(null),
          onFocus: () => onHover(item.href),
          onBlur: () => onHover(null),
          className: cn(
            "relative isolate flex cursor-pointer items-center whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring",
            vertical && "py-3 text-sm",
            isHighlighted ? "text-foreground" : "text-muted-foreground hover:text-foreground"
          ),
        };

        return (
          <li key={item.href}>
            {isHash ? (
              <a href={item.href} {...sharedProps}>
                {linkContent}
              </a>
            ) : (
              <Link href={item.href} {...sharedProps}>
                {linkContent}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function FloatingGlassNavbar({
  brandName,
  brandIcon,
  navItems,
  ctaLabel,
  onCtaClick,
  secondaryLabel,
  onSecondaryClick,
  userName,
  onLogout,
  theme = "dark",
  onToggleTheme,
  brandHref = "/",
  activeHref,
  defaultActiveHref,
  onNavigate,
  trackSections = false,
  position = "fixed",
  className,
}: FloatingGlassNavbarProps) {
  const [internalActive, setInternalActive] = useState(defaultActiveHref ?? navItems[0]?.href ?? "");
  const [hovered, setHovered] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const desktopId = useId();
  const mobileId = useId();
  const panelId = useId();

  const reduceMotion = useReducedMotion() ?? false;
  const active = activeHref ?? internalActive;
  const isLight = theme === "light";

  const handleSelect = useCallback(
    (href: string) => {
      setInternalActive(href);
      setOpen(false);
      onNavigate?.(href);
    },
    [onNavigate]
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!trackSections) return;

    const sections = navItems
      .map((item) => item.href)
      .filter((href) => href.startsWith("#") && href.length > 1)
      .map((href) => document.getElementById(href.slice(1)))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const inView = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (inView) setInternalActive(`#${inView.target.id}`);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.25, 0.5, 1] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [trackSections, navItems]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onResize = (e: MediaQueryListEvent) => e.matches && setOpen(false);

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    wide.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      wide.removeEventListener("change", onResize);
    };
  }, [open]);

  const ctaClasses = isLight
    ? "inline-flex h-9 cursor-pointer items-center justify-center rounded-full bg-[#0f172a] px-4 text-xs font-semibold tracking-wide text-white transition-colors duration-200 hover:bg-[#1e293b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
    : "inline-flex h-9 cursor-pointer items-center justify-center rounded-full bg-[#f4f5f7] px-4 text-xs font-semibold tracking-wide text-[#090b0f] transition-colors duration-200 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]";

  return (
    <header className={cn("pointer-events-none z-50 flex justify-center px-3", POSITION[position], className)}>
      <motion.div
        ref={rootRef}
        initial={reduceMotion ? false : { y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 280, damping: 28, delay: 0.05 }}
        className="pointer-events-auto relative w-full max-w-md lg:w-auto lg:max-w-none"
      >
        <nav
          aria-label="Primary navigation"
          className={cn(
            "glass-nav relative flex items-center justify-between gap-2 rounded-full px-2 py-1.5 transition-[background-color,box-shadow,border-color] duration-250 lg:gap-2.5",
            scrolled && "glass-nav-scrolled"
          )}
        >
          {/* Brand */}
          <Link
            href={brandHref}
            className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 pl-1.5 pr-3 font-display text-sm font-semibold tracking-tight text-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border",
                isLight
                  ? "border-slate-900/12 bg-slate-900 text-white"
                  : "border-white/12 bg-[#141820] text-slate-200"
              )}
              data-keep-white="true"
            >
              {brandIcon ?? <span aria-hidden="true">{brandName.charAt(0).toUpperCase()}</span>}
            </span>
            <span>{brandName}</span>
          </Link>

          {/* Desktop links */}
          <div className="hidden lg:block">
            <NavLinks
              items={navItems}
              active={active}
              hovered={hovered}
              layoutId={`nav-pill-${desktopId}`}
              isLight={isLight}
              reduceMotion={reduceMotion}
              onHover={setHovered}
              onSelect={handleSelect}
            />
          </div>

          {/* Desktop actions */}
          <div className="hidden items-center gap-1.5 lg:flex">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
                title={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
                className={cn(
                  "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isLight
                    ? "border-slate-900/12 bg-white/80 text-slate-700 hover:border-slate-900/25 hover:bg-white hover:text-slate-950"
                    : "border-white/12 bg-[#141820]/85 text-slate-300 hover:border-white/25 hover:text-white"
                )}
              >
                {isLight ? <Moon className="h-4 w-4 text-[#2563eb]" /> : <Sun className="h-4 w-4 text-[#e6b333]" />}
              </button>
            )}

            {userName ? (
              <>
                <span className="glass-subtle inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-foreground">
                  <User className={cn("h-3.5 w-3.5", isLight ? "text-[#2563eb]" : "text-[#5ea4ff]")} />
                  <span className="max-w-[130px] truncate">{userName}</span>
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/12 px-3.5 text-xs font-medium text-muted-foreground transition-colors duration-200 hover:border-white/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log out
                </button>
              </>
            ) : (
              <>
                {secondaryLabel && onSecondaryClick && (
                  <button
                    type="button"
                    onClick={onSecondaryClick}
                    className="inline-flex h-9 cursor-pointer items-center justify-center rounded-full border border-white/12 px-3.5 text-xs font-medium text-muted-foreground transition-colors duration-200 hover:border-white/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {secondaryLabel}
                  </button>
                )}
                <button type="button" onClick={onCtaClick} data-keep-white={isLight ? "true" : undefined} className={ctaClasses}>
                  {ctaLabel}
                </button>
              </>
            )}
          </div>

          {/* Mobile quick theme toggle + menu toggle */}
          <div className="flex items-center gap-1 lg:hidden">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
                className={cn(
                  "flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors",
                  isLight
                    ? "border-slate-900/12 bg-white/80 text-slate-700"
                    : "border-white/12 bg-[#141820]/85 text-slate-300"
                )}
              >
                {isLight ? <Moon className="h-4 w-4 text-[#2563eb]" /> : <Sun className="h-4 w-4 text-[#e6b333]" />}
              </button>
            )}
            <button
              ref={toggleRef}
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={open ? "Close menu" : "Open menu"}
              className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span aria-hidden="true" className="relative block h-3.5 w-5">
                <span
                  className={cn(
                    "absolute left-0 block h-0.5 w-5 rounded-full bg-current transition-all duration-300 motion-reduce:transition-none",
                    open ? "top-1.5 rotate-45" : "top-0"
                  )}
                />
                <span
                  className={cn(
                    "absolute left-0 top-1.5 block h-0.5 w-5 rounded-full bg-current transition-all duration-200 motion-reduce:transition-none",
                    open ? "scale-x-0 opacity-0" : "opacity-100"
                  )}
                />
                <span
                  className={cn(
                    "absolute left-0 block h-0.5 w-5 rounded-full bg-current transition-all duration-300 motion-reduce:transition-none",
                    open ? "top-1.5 -rotate-45" : "top-3"
                  )}
                />
              </span>
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {open && (
            <motion.div
              id={panelId}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
              transition={reduceMotion ? { duration: 0.1 } : SPRING}
              style={{ transformOrigin: "top center" }}
              className="glass-nav glass-nav-scrolled absolute inset-x-0 top-full mt-2 rounded-2xl p-2 lg:hidden"
            >
              <NavLinks
                items={navItems}
                active={active}
                hovered={hovered}
                layoutId={`nav-pill-${mobileId}`}
                vertical
                isLight={isLight}
                reduceMotion={reduceMotion}
                onHover={setHovered}
                onSelect={handleSelect}
              />

              <div className="mt-2 flex flex-col gap-2 border-t border-white/10 p-1 pt-3">
                {userName ? (
                  <>
                    <div className="glass-subtle flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground">
                      <User className={cn("h-4 w-4", isLight ? "text-[#2563eb]" : "text-[#5ea4ff]")} />
                      <span className="truncate">{userName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onLogout?.();
                      }}
                      className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                    >
                      <LogOut className="h-4 w-4" />
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    {secondaryLabel && onSecondaryClick && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onSecondaryClick();
                        }}
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-white/15 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                      >
                        {secondaryLabel}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onCtaClick();
                      }}
                      data-keep-white={isLight ? "true" : undefined}
                      className={cn(ctaClasses, "h-11 w-full rounded-xl text-sm")}
                    >
                      {ctaLabel}
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </header>
  );
}

export default FloatingGlassNavbar;
