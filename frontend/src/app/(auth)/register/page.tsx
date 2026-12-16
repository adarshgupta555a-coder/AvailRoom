import Box from "@mui/material/Box";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/features/auth/components/RegisterForm";
import { getServerSession } from "@/lib/auth/serverSession";
import { APP_ROUTES } from "@/lib/constants/routes";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getServerSession();
  if (session.status === "authenticated") {
    redirect(APP_ROUTES.ADMIN_DASHBOARD);
  }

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
      <RegisterForm />
    </Box>
  );
}
