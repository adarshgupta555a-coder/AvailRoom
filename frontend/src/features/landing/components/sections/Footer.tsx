"use client";

import Link from "next/link";
import { Container } from "../Container";
import { EARLY_ACCESS_HREF, NAV_LINKS, SUPPORT_EMAIL } from "../../data";
import { useLenis } from "../../hooks/useSmoothScroll";
import styles from "./Footer.module.css";

export function Footer({ consoleHref, consoleLabel }: { consoleHref: string; consoleLabel: string }) {
  const lenis = useLenis();
  const year = new Date().getFullYear();

  const backToTop = () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.4 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className={styles.footer}>
      <Container>
        <div className={styles.grid}>
          <div className={styles.brand}>
            <a href="#top" className={styles.logo} aria-label="Avail Rent — back to top">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/avail_rent_logo.svg" alt="" width={40} height={40} />
              <span>
                Avail<b>Rent</b>
              </span>
            </a>
            <p className={styles.tagline}>
              Rent, rooms, meter readings, tenants and deposits — managed from one app.
            </p>
          </div>

          <nav className={styles.col} aria-label="Product">
            <h3>Product</h3>
            <ul>
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
              <li>
                <a href="#download">Get the app</a>
              </li>
            </ul>
          </nav>

          <nav className={styles.col} aria-label="Support">
            <h3>Support</h3>
            <ul>
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`}>Contact support</a>
              </li>
              <li>
                <a href={EARLY_ACCESS_HREF}>Request early access</a>
              </li>
              <li>
                <Link href={consoleHref}>{consoleLabel}</Link>
              </li>
            </ul>
          </nav>

          <div className={styles.col}>
            <h3>Get in touch</h3>
            <a className={styles.mail} href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
            <p className={styles.small}>For owners, managers and tenants using Avail Rent.</p>
          </div>
        </div>

        <div className={styles.bottom}>
          <p>© {year} Avail Rent. All rights reserved.</p>
          <button type="button" className={styles.top} onClick={backToTop}>
            Back to top
            <span aria-hidden="true">↑</span>
          </button>
        </div>
      </Container>
    </footer>
  );
}
