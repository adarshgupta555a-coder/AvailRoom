import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AuthGuard } from "@/components/guards/AuthGuard";
import { AdminShell } from "@/components/layout/AdminShell";
import { getServerSession } from "@/lib/auth/serverSession";
import { APP_ROUTES } from "@/lib/constants/routes";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getServerSession();

  if (session.status === "forbidden") {
    redirect(`${APP_ROUTES.LOGIN}?error=forbidden`);
  }

  if (session.status !== "authenticated") {
    redirect(APP_ROUTES.LOGIN);
  }

  return (
    <AuthGuard>
      <AdminShell>{children}</AdminShell>
    </AuthGuard>
  );
}
