import type { Metadata } from "next";
import { Space_Grotesk, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-ibm-plex-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("algoverse_theme");if(t==="light"){var r=document.documentElement;r.classList.remove("dark");r.classList.add("light");r.dataset.theme="light";r.style.colorScheme="light";}}catch(e){}})();`;

export const metadata: Metadata = {
  title: "AlgoVerse 3D — Precision Algorithm Visualization & Complexity Lab",
  description:
    "Interactive 3D visualizations of Quick Sort (Hoare Partitioning), Binary Heap Sort, Merge Sort, Insertion Sort, and real-time stage & complexity profiling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`dark ${spaceGrotesk.variable} ${ibmPlexSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="theme-backdrop min-h-full bg-background text-foreground selection:bg-[#5ea4ff]/25 selection:text-foreground">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
