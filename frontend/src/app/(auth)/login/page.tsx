import Box from "@mui/material/Box";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { getServerSession } from "@/lib/auth/serverSession";
import { APP_ROUTES } from "@/lib/constants/routes";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{
    redirect?: string;
    error?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getServerSession();
  if (session.status === "authenticated") {
    redirect(APP_ROUTES.ADMIN_DASHBOARD);
  }

  const params = await searchParams;
  const initialError =
    params.error === "forbidden"
      ? "Access restricted to System Administrators (SUPER_ADMIN) only."
      : null;

  return (
    <Box
      component="main"
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "background.default",
        px: 2,
        py: 4,
      }}
    >
      <LoginForm redirectTo={params.redirect} initialError={initialError} />
    </Box>
  );
}
