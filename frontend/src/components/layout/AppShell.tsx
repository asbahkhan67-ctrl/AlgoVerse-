"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FloatingGlassNavbar, type NavItem } from "@/components/ui/floating-glassmorphic-navbar";
import { BrandCubeLogo } from "@/components/ui/BrandCubeLogo";
import { QuickAuthModal } from "@/components/auth/QuickAuthModal";
import { useAuthStore } from "@/store/useAuthStore";
import { useThemeStore } from "@/store/useThemeStore";

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/" },
  { label: "Quick Sort", href: "/simulator/quicksort" },
  { label: "Heap Sort", href: "/simulator/heapsort" },
  { label: "Merge Sort", href: "/simulator/mergesort" },
  { label: "Insertion Sort", href: "/simulator/insertionsort" },
  { label: "Race Arena", href: "/arena" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [quickAuthOpen, setQuickAuthOpen] = useState(false);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const hydrateSession = useAuthStore((s) => s.hydrateSession);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const hydrateTheme = useThemeStore((s) => s.hydrateTheme);

  useEffect(() => {
    hydrateTheme();
    void hydrateSession();
  }, [hydrateTheme, hydrateSession]);

  const isAuthPage = pathname.startsWith("/auth");

  return (
    <div className="relative flex min-h-screen flex-col">
      {!isAuthPage && (
        <FloatingGlassNavbar
          brandName="AlgoVerse"
          brandHref="/"
          brandIcon={<BrandCubeLogo className="h-4 w-4" />}
          navItems={NAV_ITEMS}
          activeHref={pathname}
          secondaryLabel="Log in"
          onSecondaryClick={() => setQuickAuthOpen(true)}
          ctaLabel="Sign up"
          onCtaClick={() => router.push("/auth/signup")}
          userName={user?.name ?? null}
          onLogout={logout}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      )}

      <main className="flex-1">{children}</main>

      <QuickAuthModal open={quickAuthOpen} onClose={() => setQuickAuthOpen(false)} />
    </div>
  );
}
