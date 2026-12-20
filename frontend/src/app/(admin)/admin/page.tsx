import { redirect } from "next/navigation";
import { APP_ROUTES } from "@/lib/constants/routes";

export default function AdminIndexPage() {
  redirect(APP_ROUTES.ADMIN_DASHBOARD);
}
