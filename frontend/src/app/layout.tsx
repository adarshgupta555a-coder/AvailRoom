import type { Metadata } from "next";
import { getServerSession } from "@/lib/auth/serverSession";
import { AppProviders } from "@/providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "AvailRoom Super Admin",
  description: "Platform governance and administration console for AvailRoom",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const serverSession = await getServerSession();
  const initialSession =
    serverSession.status === "authenticated" ? serverSession.session : null;

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AppProviders initialSession={initialSession} initialSessionLoaded>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
