"use client";

import { Inter, Poppins } from "next/font/google";
import { APP_ROUTES } from "@/lib/constants/routes";
import { LenisContext, useSmoothScroll } from "../hooks/useSmoothScroll";
import { useReveal } from "../hooks/useReveal";
import { useParallax } from "../hooks/useParallax";
import { useTheme } from "../hooks/useTheme";
import { Nav } from "./sections/Nav";
import { Hero } from "./sections/Hero";
import { Marquee } from "./sections/Marquee";
import { Spaces } from "./sections/Spaces";
import { Features } from "./sections/Features";
import { Roles } from "./sections/Roles";
import { Steps } from "./sections/Steps";
import { Billing } from "./sections/Billing";
import { Faq } from "./sections/Faq";
import { Download } from "./sections/Download";
import { Footer } from "./sections/Footer";
import styles from "./landing.module.css";

// Same Poppins family as the mobile app; next/font self-hosts latin-subset woff2.
const poppins = Poppins({
  weight: ["500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-poppins",
  display: "swap",
});

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export function LandingPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const lenis = useSmoothScroll();
  const { theme, toggle } = useTheme();
  useReveal();
  useParallax();

  const consoleHref = isAuthenticated ? APP_ROUTES.ADMIN_DASHBOARD : APP_ROUTES.LOGIN;
  const consoleLabel = isAuthenticated ? "Open dashboard" : "Admin login";

  return (
    <LenisContext.Provider value={lenis}>
      <div
        className={`${styles.page} ${poppins.variable} ${inter.variable}`}
        data-theme={theme ?? undefined}
      >
        <Nav theme={theme} onToggleTheme={toggle} consoleHref={consoleHref} consoleLabel={consoleLabel} />
        <main id="top">
          <Hero />
          <Marquee />
          <Spaces />
          <Features />
          <Roles />
          <Steps />
          <Billing />
          <Faq />
          <Download consoleHref={consoleHref} consoleLabel={consoleLabel} />
        </main>
        <Footer consoleHref={consoleHref} consoleLabel={consoleLabel} />
      </div>
    </LenisContext.Provider>
  );
}
