import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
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
        background:
          "radial-gradient(circle at 20% 20%, rgba(29, 78, 216, 0.08), transparent 45%), radial-gradient(circle at 80% 80%, rgba(2, 132, 199, 0.07), transparent 45%), #f8fafc",
        px: 2,
        py: 4,
      }}
    >
      <Stack spacing={2.5} sx={{ width: "100%", maxWidth: 420, alignItems: "center" }}>
        <LoginForm redirectTo={params.redirect} initialError={initialError} />
        <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center" }}>
          Protected platform console · Role-based access &amp; audit logging enabled
        </Typography>
      </Stack>
    </Box>
  );
}
