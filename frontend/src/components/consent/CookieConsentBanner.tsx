"use client";

import { useState } from "react";
import CookieOutlinedIcon from "@mui/icons-material/CookieOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import { useCookieConsent } from "@/providers/CookieConsentProvider";

export function CookieConsentBanner() {
  const {
    consent,
    hydrated,
    preferencesOpen,
    acceptAll,
    rejectOptional,
    savePreferences,
    openPreferences,
    closePreferences,
  } = useCookieConsent();

  const [analyticsDraft, setAnalyticsDraft] = useState<boolean | null>(null);
  const effectiveDraft = analyticsDraft ?? consent.analytics;

  const handleClose = () => {
    setAnalyticsDraft(null);
    closePreferences();
  };

  const showBanner = hydrated && !consent.decided;

  return (
    <>
      {showBanner ? (
        <Box
          role="region"
          aria-label="Cookie consent"
          sx={{
            position: "fixed",
            bottom: { xs: 12, sm: 20 },
            left: { xs: 12, sm: 24 },
            right: { xs: 12, sm: 24 },
            zIndex: 1400,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <Paper
            elevation={8}
            sx={{
              pointerEvents: "auto",
              maxWidth: 860,
              width: "100%",
              p: { xs: 2, sm: 2.5 },
              borderRadius: 3,
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              sx={{
                alignItems: { xs: "flex-start", md: "center" },
                justifyContent: "space-between",
              }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                <CookieOutlinedIcon color="primary" sx={{ mt: 0.25 }} />
                <Stack spacing={0.5}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    We respect your privacy
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    We use essential cookies for sign-in security and optional
                    first-party analytics to understand public page visits. No
                    personal data or IP addresses are stored.
                  </Typography>
                </Stack>
              </Stack>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                sx={{ flexShrink: 0, width: { xs: "100%", md: "auto" } }}
              >
                <Button
                  variant="text"
                  size="small"
                  onClick={() => {
                    setAnalyticsDraft(consent.analytics);
                    openPreferences();
                  }}
                >
                  Preferences
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={rejectOptional}
                >
                  Reject Optional
                </Button>
                <Button
                  variant="contained"
                  size="small"
                  onClick={acceptAll}
                >
                  Accept All
                </Button>
              </Stack>
            </Stack>
          </Paper>
        </Box>
      ) : null}

      <Dialog
        open={preferencesOpen}
        onClose={handleClose}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Cookie Preferences</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Box>
              <FormControlLabel
                control={<Switch checked disabled />}
                label={
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    Essential Cookies (Always Active)
                  </Typography>
                }
              />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block" }}
              >
                Required for authentication, session security, and basic
                navigation.
              </Typography>
            </Box>

            <Divider />

            <Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={effectiveDraft}
                    onChange={(e) => setAnalyticsDraft(e.target.checked)}
                    slotProps={{ input: { "aria-label": "Analytics cookies" } }}
                  />
                }
                label={
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    Website Analytics (Optional)
                  </Typography>
                }
              />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block" }}
              >
                Measures anonymous public page views, traffic sources, and
                coarse device stats. You can withdraw consent anytime.
              </Typography>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose} color="inherit">
            Cancel
          </Button>
          <Button
            variant="outlined"
            onClick={() => {
              setAnalyticsDraft(null);
              rejectOptional();
            }}
          >
            Reject Optional
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              const next = effectiveDraft;
              setAnalyticsDraft(null);
              savePreferences(next);
            }}
          >
            Save Preferences
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
