"use client";

import { alpha, createTheme } from "@mui/material/styles";

const PRIMARY_MAIN = "#1d4ed8";
const SLATE_900 = "#0f172a";
const SLATE_600 = "#475569";
const SLATE_200 = "#e2e8f0";
const SLATE_100 = "#f1f5f9";
const SLATE_50 = "#f8fafc";

export const adminTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: PRIMARY_MAIN,
      light: "#3b82f6",
      dark: "#1e40af",
      contrastText: "#ffffff",
    },
    secondary: {
      main: SLATE_600,
      light: "#64748b",
      dark: "#334155",
      contrastText: "#ffffff",
    },
    background: {
      default: SLATE_50,
      paper: "#ffffff",
    },
    text: {
      primary: SLATE_900,
      secondary: SLATE_600,
    },
    divider: SLATE_200,
    error: {
      main: "#dc2626",
    },
    warning: {
      main: "#d97706",
    },
    success: {
      main: "#15803d",
    },
    info: {
      main: "#0284c7",
    },
  },
  shape: {
    borderRadius: 10,
  },
  typography: {
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    h4: {
      fontWeight: 700,
      fontSize: "1.625rem",
      letterSpacing: "-0.025em",
      color: SLATE_900,
    },
    h5: {
      fontWeight: 700,
      fontSize: "1.25rem",
      letterSpacing: "-0.02em",
      color: SLATE_900,
    },
    h6: {
      fontWeight: 600,
      fontSize: "1.05rem",
      letterSpacing: "-0.01em",
      color: SLATE_900,
    },
    subtitle1: {
      fontWeight: 600,
      lineHeight: 1.4,
    },
    subtitle2: {
      fontWeight: 600,
      lineHeight: 1.4,
    },
    body1: {
      fontSize: "0.9375rem",
      lineHeight: 1.5,
    },
    body2: {
      fontSize: "0.875rem",
      lineHeight: 1.5,
    },
    button: {
      textTransform: "none",
      fontWeight: 600,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: SLATE_50,
          color: SLATE_900,
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 8,
          paddingInline: 14,
          fontSize: "0.875rem",
          transition: "background-color 150ms ease, border-color 150ms ease, color 150ms ease",
        },
        sizeLarge: {
          minHeight: 44,
        },
        sizeSmall: {
          paddingInline: 10,
          fontSize: "0.8rem",
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          fontVariantNumeric: "tabular-nums",
        },
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          border: `1px solid ${SLATE_200}`,
          borderRadius: 12,
          boxShadow: "0 1px 2px 0 rgba(15, 23, 42, 0.03)",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 14,
          border: `1px solid ${SLATE_200}`,
          boxShadow:
            "0 20px 25px -5px rgba(15, 23, 42, 0.1), 0 8px 10px -6px rgba(15, 23, 42, 0.08)",
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 10,
          border: `1px solid ${SLATE_200}`,
          boxShadow:
            "0 10px 15px -3px rgba(15, 23, 42, 0.08), 0 4px 6px -4px rgba(15, 23, 42, 0.05)",
        },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: {
          borderRadius: 12,
          border: `1px solid ${SLATE_200}`,
          boxShadow:
            "0 10px 15px -3px rgba(15, 23, 42, 0.08), 0 4px 6px -4px rgba(15, 23, 42, 0.05)",
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: "small",
        fullWidth: true,
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: "#ffffff",
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: "#94a3b8",
          },
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          backgroundColor: SLATE_50,
          "& .MuiTableCell-head": {
            fontWeight: 600,
            fontSize: "0.75rem",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            color: SLATE_600,
            borderBottom: `1px solid ${SLATE_200}`,
          },
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          "&:last-child td": {
            borderBottom: 0,
          },
          "&:hover": {
            backgroundColor: alpha(SLATE_100, 0.55),
          },
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          minHeight: 42,
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
  },
});
