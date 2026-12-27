import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { AnalyticsDashboard } from "@/features/admin/components/AnalyticsDashboard";
import { PERMISSIONS } from "@/lib/constants/roles";

export default function AdminAnalyticsPage() {
  return (
    <PermissionGuard permission={PERMISSIONS.ANALYTICS_READ}>
      <AnalyticsDashboard />
    </PermissionGuard>
  );
}
