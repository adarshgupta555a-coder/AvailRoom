"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import AnalyticsOutlinedIcon from "@mui/icons-material/AnalyticsOutlined";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CreditCardOutlinedIcon from "@mui/icons-material/CreditCardOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import KeyOutlinedIcon from "@mui/icons-material/KeyOutlined";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import { alpha } from "@mui/material/styles";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { ChangePasswordDialog } from "@/features/auth/components/ChangePasswordDialog";
import { ApiHealthBadge } from "@/features/dashboard/components/ApiHealthBadge";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/lib/constants/roles";
import { APP_ROUTES } from "@/lib/constants/routes";

const DRAWER_WIDTH = 264;

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  requiredPermission?: string;
}

interface NavGroup {
  title: string;
  items: readonly NavItem[];
}

const NAV_GROUPS: readonly NavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: APP_ROUTES.ADMIN_DASHBOARD,
        icon: <DashboardOutlinedIcon fontSize="small" />,
      },
      {
        label: "Analytics",
        href: APP_ROUTES.ADMIN_ANALYTICS,
        icon: <AnalyticsOutlinedIcon fontSize="small" />,
        requiredPermission: PERMISSIONS.ANALYTICS_READ,
      },
    ],
  },
  {
    title: "Business & Billing",
    items: [
      {
        label: "Owners",
        href: APP_ROUTES.ADMIN_OWNERS,
        icon: <BusinessOutlinedIcon fontSize="small" />,
      },
      {
        label: "Plans",
        href: APP_ROUTES.ADMIN_PLANS,
        icon: <LayersOutlinedIcon fontSize="small" />,
      },
      {
        label: "Subscriptions",
        href: APP_ROUTES.ADMIN_SUBSCRIPTIONS,
        icon: <CreditCardOutlinedIcon fontSize="small" />,
        requiredPermission: PERMISSIONS.SUBSCRIPTION_VERIFY,
      },
      {
        label: "Payment Verification",
        href: APP_ROUTES.ADMIN_PAYMENT_VERIFICATION,
        icon: <FactCheckOutlinedIcon fontSize="small" />,
        requiredPermission: PERMISSIONS.SUBSCRIPTION_VERIFY,
      },
    ],
  },
  {
    title: "Governance & Security",
    items: [
      {
        label: "Roles & RBAC",
        href: APP_ROUTES.ADMIN_ROLES,
        icon: <SecurityOutlinedIcon fontSize="small" />,
        requiredPermission: PERMISSIONS.RBAC_MANAGE,
      },
      {
        label: "Audit Logs",
        href: APP_ROUTES.ADMIN_AUDIT_LOGS,
        icon: <HistoryOutlinedIcon fontSize="small" />,
        requiredPermission: PERMISSIONS.AUDIT_READ,
      },
    ],
  },
];

export interface AdminShellProps {
  children: ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { hasPermission } = usePermissions();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.requiredPermission || hasPermission(item.requiredPermission)
    ),
  })).filter((group) => group.items.length > 0);

  const activeNavItem = visibleGroups
    .flatMap((group) => group.items)
    .find(
      (item) =>
        pathname === item.href || pathname.startsWith(`${item.href}/`)
    );

  const handleLogout = async () => {
    setAnchorEl(null);
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const initials = (user?.name ?? "SA")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const drawerContent = (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        bgcolor: "background.paper",
      }}
    >
      <Box sx={{ px: 2.5, py: 2.25 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              background: "linear-gradient(135deg, #1d4ed8 0%, #0284c7 100%)",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 2px 8px rgba(29, 78, 216, 0.28)",
            }}
          >
            <AdminPanelSettingsOutlinedIcon fontSize="small" />
          </Box>
          <Box>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.01em" }}
            >
              AvailRoom
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Platform Governance
            </Typography>
          </Box>
        </Stack>
      </Box>

      <Divider />

      <Box
        component="nav"
        aria-label="Admin navigation"
        sx={{ px: 1.5, py: 1.5, flexGrow: 1, overflowY: "auto" }}
      >
        <Stack spacing={2}>
          {visibleGroups.map((group) => (
            <Box key={group.title}>
              <Typography
                variant="overline"
                sx={{
                  px: 1.5,
                  mb: 0.5,
                  display: "block",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "text.secondary",
                }}
              >
                {group.title}
              </Typography>
              <List disablePadding>
                {group.items.map((item) => {
                  const isSelected =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <ListItemButton
                      key={item.href}
                      component={Link}
                      href={item.href}
                      selected={isSelected}
                      onClick={() => setMobileOpen(false)}
                      sx={{
                        borderRadius: 2,
                        mb: 0.35,
                        py: 0.85,
                        px: 1.5,
                        "&.Mui-selected": {
                          bgcolor: alpha("#1d4ed8", 0.09),
                          color: "primary.main",
                          "& .MuiListItemIcon-root": {
                            color: "primary.main",
                          },
                        },
                        "&:hover": {
                          bgcolor: isSelected
                            ? alpha("#1d4ed8", 0.13)
                            : "rgba(241, 245, 249, 0.9)",
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{ minWidth: 34, color: "text.secondary" }}
                      >
                        {item.icon}
                      </ListItemIcon>
                      <ListItemText
                        primary={item.label}
                        slotProps={{
                          primary: {
                            sx: {
                              fontSize: "0.855rem",
                              fontWeight: isSelected ? 600 : 500,
                            },
                          },
                        }}
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          ))}
        </Stack>
      </Box>

      <Divider />

      <Box sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
          <Avatar
            sx={{
              width: 34,
              height: 34,
              bgcolor: alpha("#1d4ed8", 0.12),
              color: "primary.main",
              fontSize: "0.78rem",
              fontWeight: 700,
            }}
          >
            {initials}
          </Avatar>
          <Box sx={{ minWidth: 0, flexGrow: 1 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {user?.name ?? "System Admin"}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ display: "block" }}
            >
              {user?.email ?? user?.mobile_no ?? "SUPER_ADMIN"}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      <AppBar
        position="fixed"
        color="inherit"
        sx={{
          width: {
            md: sidebarOpen ? `calc(100% - ${DRAWER_WIDTH}px)` : "100%",
          },
          ml: { md: sidebarOpen ? `${DRAWER_WIDTH}px` : 0 },
          transition: "width 180ms ease, margin-left 180ms ease",
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: "rgba(255, 255, 255, 0.9)",
          backdropFilter: "blur(8px)",
        }}
      >
        <Toolbar sx={{ justifyContent: "space-between", minHeight: 64 }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
            <IconButton
              color="inherit"
              aria-label="Open navigation menu"
              edge="start"
              onClick={() => setMobileOpen((prev) => !prev)}
              sx={{ display: { md: "none" } }}
            >
              <MenuIcon />
            </IconButton>

            <Tooltip title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}>
              <IconButton
                color="inherit"
                aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
                edge="start"
                onClick={() => setSidebarOpen((prev) => !prev)}
                sx={{ display: { xs: "none", md: "inline-flex" } }}
              >
                {sidebarOpen ? <MenuOpenIcon /> : <MenuIcon />}
              </IconButton>
            </Tooltip>

            <Stack
              direction="row"
              spacing={0.75}
              sx={{ alignItems: "center", display: { xs: "none", sm: "flex" } }}
            >
              <Typography variant="body2" color="text.secondary">
                Admin
              </Typography>
              {activeNavItem ? (
                <>
                  <ChevronRightIcon fontSize="small" color="disabled" />
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {activeNavItem.label}
                  </Typography>
                </>
              ) : null}
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
            <ApiHealthBadge />
            <Chip
              label="SUPER_ADMIN"
              size="small"
              color="primary"
              variant="outlined"
              sx={{
                fontWeight: 600,
                fontSize: "0.7rem",
                height: 26,
                display: { xs: "none", md: "inline-flex" },
              }}
            />
            <NotificationBell />
            <IconButton
              onClick={(e) => setAnchorEl(e.currentTarget)}
              aria-label="Account menu"
              size="small"
              sx={{ p: 0.25 }}
            >
              <Avatar
                sx={{
                  width: 34,
                  height: 34,
                  bgcolor: "primary.main",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                }}
              >
                {initials}
              </Avatar>
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
            >
              <Box sx={{ px: 2, py: 1.25, minWidth: 210 }}>
                <Typography variant="subtitle2">{user?.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {user?.email ?? user?.mobile_no}
                </Typography>
              </Box>
              <Divider />
              <MenuItem
                onClick={() => {
                  setAnchorEl(null);
                  setChangePwdOpen(true);
                }}
              >
                <ListItemIcon>
                  <KeyOutlinedIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText>Change password</ListItemText>
              </MenuItem>
              <MenuItem onClick={handleLogout} disabled={isLoggingOut}>
                <ListItemIcon>
                  <LogoutOutlinedIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText>
                  {isLoggingOut ? "Signing out..." : "Sign out"}
                </ListItemText>
              </MenuItem>
            </Menu>
          </Stack>
        </Toolbar>
      </AppBar>

      <Box
        component="aside"
        sx={{
          width: { md: sidebarOpen ? DRAWER_WIDTH : 0 },
          flexShrink: { md: 0 },
          transition: "width 180ms ease",
          overflow: "hidden",
        }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": {
              boxSizing: "border-box",
              width: DRAWER_WIDTH,
              borderRight: "1px solid",
              borderColor: "divider",
            },
          }}
        >
          {drawerContent}
        </Drawer>

        <Drawer
          variant="persistent"
          open={sidebarOpen}
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              boxSizing: "border-box",
              width: DRAWER_WIDTH,
              borderRight: "1px solid",
              borderColor: "divider",
            },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: {
            md: sidebarOpen ? `calc(100% - ${DRAWER_WIDTH}px)` : "100%",
          },
          transition: "width 180ms ease",
          pt: 10,
          pb: 5,
          px: { xs: 2, sm: 3, md: 4 },
        }}
      >
        {children}
      </Box>

      <ChangePasswordDialog
        open={changePwdOpen}
        onClose={() => setChangePwdOpen(false)}
      />
    </Box>
  );
}
