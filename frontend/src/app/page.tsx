import type { Metadata, Viewport } from "next";
import { getServerSession } from "@/lib/auth/serverSession";
import { LandingPage } from "@/features/landing/components/LandingPage";

export const dynamic = "force-dynamic";

const TITLE = "Avail Rent — Rent, bills & tenants on autopilot";
const DESCRIPTION =
  "Avail Rent brings properties, rooms, meter billing, invoices, deposits and tenant KYC into one mobile app with a self-service tenant portal.";
const SHARE_IMAGE = { url: "/landing/photos/hero-bedroom-chennai.jpg", width: 1400, height: 933, alt: "Avail Rent" };

export const metadata: Metadata = {
  // Absolute base for share-image URLs; set NEXT_PUBLIC_SITE_URL in production.
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Avail Rent", title: TITLE, description: DESCRIPTION, images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [SHARE_IMAGE.url] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e081e" },
  ],
};

export default async function HomePage() {
  const session = await getServerSession();
  return <LandingPage isAuthenticated={session.status === "authenticated"} />;
}
