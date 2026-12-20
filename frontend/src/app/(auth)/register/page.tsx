import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/serverSession";
import { APP_ROUTES } from "@/lib/constants/routes";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getServerSession();
  if (session.status === "authenticated") {
    redirect(APP_ROUTES.ADMIN_DASHBOARD);
  }
  redirect(APP_ROUTES.LOGIN);
}
