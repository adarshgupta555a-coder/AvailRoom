"use client";

import { useState } from "react";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import DevicesOutlinedIcon from "@mui/icons-material/DevicesOutlined";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import LanguageOutlinedIcon from "@mui/icons-material/LanguageOutlined";
import PeopleOutlineOutlinedIcon from "@mui/icons-material/PeopleOutlineOutlined";
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { BarChart } from "@mui/x-charts/BarChart";
import { LineChart } from "@mui/x-charts/LineChart";
import { PieChart } from "@mui/x-charts/PieChart";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { analyticsService } from "@/features/admin/services/analyticsService";
import { parseApiError } from "@/lib/api/apiError";
import type { AnalyticsGranularity } from "@/types/analytics";

type PresetRange = "7" | "30" | "90" | "custom";

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${mins}m ${rem}s`;
}

function formatBucketLabel(iso: string, granularity: AnalyticsGranularity): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (granularity === "monthly") {
    return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  }
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export function AnalyticsDashboard() {
  const [preset, setPreset] = useState<PresetRange>("30");
  const [granularity, setGranularity] = useState<AnalyticsGranularity>("daily");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const customValid =
    preset !== "custom" || (Boolean(customFrom) && Boolean(customTo) && customFrom <= customTo);

  const overviewQuery = useQuery({
    queryKey: [
      "admin",
      "analytics",
      "overview",
      preset,
      granularity,
      customFrom,
      customTo,
    ],
    enabled: customValid,
    queryFn: () =>
      analyticsService.getOverview({
        granularity,
        ...(preset === "custom"
          ? { from: customFrom, to: customTo }
          : { days: Number(preset) }),
      }),
  });

  const realtimeQuery = useQuery({
    queryKey: ["admin", "analytics", "realtime"],
    queryFn: () => analyticsService.getRealtime(),
    refetchInterval: 30_000,
  });

  const data = overviewQuery.data;
  const liveVisitors =
    realtimeQuery.data?.liveVisitors ?? data?.summary.liveVisitors ?? 0;

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Website Analytics"
        subtitle="First-party consented public website traffic, devices, sources, and registration conversions."
        actions={
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <Chip
              size="small"
              color="success"
              variant="outlined"
              icon={<FiberManualRecordIcon sx={{ fontSize: 10 }} />}
              label={`${liveVisitors} live (5m)`}
            />
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshOutlinedIcon />}
              onClick={() => {
                void overviewQuery.refetch();
                void realtimeQuery.refetch();
              }}
              disabled={overviewQuery.isFetching}
            >
              Refresh
            </Button>
          </Stack>
        }
      />

      {/* Filter Bar */}
      <Card>
        <CardContent sx={{ py: 2 }}>
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            sx={{
              alignItems: { xs: "flex-start", md: "center" },
              justifyContent: "space-between",
            }}
          >
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={preset}
                onChange={(_e, next: PresetRange | null) => {
                  if (next) setPreset(next);
                }}
                aria-label="Date range preset"
              >
                <ToggleButton value="7">7 Days</ToggleButton>
                <ToggleButton value="30">30 Days</ToggleButton>
                <ToggleButton value="90">90 Days</ToggleButton>
                <ToggleButton value="custom">Custom</ToggleButton>
              </ToggleButtonGroup>

              {preset === "custom" ? (
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <TextField
                    type="date"
                    size="small"
                    label="From"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  <TextField
                    type="date"
                    size="small"
                    label="To"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                </Stack>
              ) : null}
            </Stack>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={granularity}
              onChange={(_e, next: AnalyticsGranularity | null) => {
                if (next) setGranularity(next);
              }}
              aria-label="Traffic chart granularity"
            >
              <ToggleButton value="daily">Daily</ToggleButton>
              <ToggleButton value="weekly">Weekly</ToggleButton>
              <ToggleButton value="monthly">Monthly</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </CardContent>
      </Card>

      {!customValid ? (
        <EmptyState
          title="Select a valid custom date range"
          description="Choose both From and To dates to load analytics."
        />
      ) : overviewQuery.isLoading ? (
        <LoadingState message="Loading website analytics..." />
      ) : overviewQuery.isError ? (
        <ErrorState
          message={parseApiError(overviewQuery.error).message}
          actionLabel="Retry"
          onAction={() => void overviewQuery.refetch()}
        />
      ) : !data ? (
        <EmptyState
          title="No analytics data available"
          description="Traffic will appear here once public visitors consent to analytics."
        />
      ) : (
        <Stack spacing={3}>
          {/* KPI Cards */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
              <Card>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                    <FiberManualRecordIcon color="success" sx={{ fontSize: 14 }} />
                    <Typography variant="caption" color="text.secondary">
                      Live Visitors
                    </Typography>
                  </Stack>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {liveVisitors}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
              <Card>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                    <PeopleOutlineOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="caption" color="text.secondary">
                      Total Visitors
                    </Typography>
                  </Stack>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {data.summary.totalVisitors}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
              <Card>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                    <BarChartOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="caption" color="text.secondary">
                      Unique Visitors
                    </Typography>
                  </Stack>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {data.summary.uniqueVisitors}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
              <Card>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                    <VisibilityOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="caption" color="text.secondary">
                      Page Views
                    </Typography>
                  </Stack>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {data.summary.pageViews}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
              <Card>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                    <TimerOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="caption" color="text.secondary">
                      Avg Session
                    </Typography>
                  </Stack>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {formatDuration(data.summary.avgSessionDurationSec)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
              <Card>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                    <PersonAddAltOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="caption" color="text.secondary">
                      Registrations
                    </Typography>
                  </Stack>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {data.summary.registrations}{" "}
                    <Typography
                      component="span"
                      variant="caption"
                      color="text.secondary"
                    >
                      ({data.summary.conversionRate}%)
                    </Typography>
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Traffic Trend Chart */}
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Traffic Trend ({granularity})
              </Typography>
              {data.trafficSeries.length === 0 ? (
                <EmptyState
                  title="No traffic in selected period"
                  description="Try expanding the date range or wait for consented visits."
                />
              ) : (
                <Box sx={{ width: "100%", height: 300 }}>
                  <LineChart
                    xAxis={[
                      {
                        scaleType: "point",
                        data: data.trafficSeries.map((pt) =>
                          formatBucketLabel(pt.bucket, granularity)
                        ),
                      },
                    ]}
                    series={[
                      {
                        data: data.trafficSeries.map((pt) => pt.visitors),
                        label: "Visitors",
                      },
                      {
                        data: data.trafficSeries.map((pt) => pt.uniqueVisitors),
                        label: "Unique Visitors",
                      },
                      {
                        data: data.trafficSeries.map((pt) => pt.pageViews),
                        label: "Page Views",
                      },
                    ]}
                    height={280}
                  />
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Traffic Sources & Devices */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Typography variant="h6" sx={{ mb: 2 }}>
                    Traffic Sources
                  </Typography>
                  {data.sources.length === 0 ? (
                    <EmptyState
                      title="No source data"
                      description="Referrer and UTM sources will appear here."
                    />
                  ) : (
                    <Box sx={{ width: "100%", height: 260 }}>
                      <BarChart
                        xAxis={[
                          {
                            scaleType: "band",
                            data: data.sources.map((s) => s.label),
                          },
                        ]}
                        series={[
                          {
                            data: data.sources.map((s) => s.visitors),
                            label: "Visitors",
                          },
                        ]}
                        height={240}
                      />
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, lg: 5 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
                    <DevicesOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="h6">Devices</Typography>
                  </Stack>
                  {data.devices.length === 0 ? (
                    <EmptyState
                      title="No device data"
                      description="Mobile vs desktop breakdown will appear here."
                    />
                  ) : (
                    <Box sx={{ width: "100%", height: 260 }}>
                      <PieChart
                        series={[
                          {
                            data: data.devices.map((d, idx) => ({
                              id: idx,
                              value: d.visitors,
                              label: d.label,
                            })),
                            innerRadius: 45,
                            outerRadius: 90,
                          },
                        ]}
                        height={240}
                      />
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Top Pages, Locations & Browsers */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, lg: 5 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Typography variant="h6" sx={{ mb: 1.5 }}>
                    Most Visited Pages
                  </Typography>
                  {data.topPages.length === 0 ? (
                    <EmptyState
                      title="No page views yet"
                      description="Public page visits will appear here."
                    />
                  ) : (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Path</TableCell>
                            <TableCell align="right">Views</TableCell>
                            <TableCell align="right">Unique</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {data.topPages.map((row) => (
                            <TableRow key={row.path}>
                              <TableCell>{row.path}</TableCell>
                              <TableCell align="right">{row.views}</TableCell>
                              <TableCell align="right">
                                {row.uniqueVisitors}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, md: 6, lg: 4 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                    <LanguageOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="h6">Approximate Locations</Typography>
                  </Stack>
                  {data.locations.length === 0 ? (
                    <EmptyState
                      title="No location data"
                      description="Country and city approximations will appear here."
                    />
                  ) : (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Country</TableCell>
                            <TableCell>City</TableCell>
                            <TableCell align="right">Visitors</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {data.locations.map((loc) => (
                            <TableRow key={`${loc.country}-${loc.city}`}>
                              <TableCell>{loc.country}</TableCell>
                              <TableCell>{loc.city}</TableCell>
                              <TableCell align="right">{loc.visitors}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, md: 6, lg: 3 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Typography variant="h6" sx={{ mb: 1.5 }}>
                    Browsers
                  </Typography>
                  {data.browsers.length === 0 ? (
                    <EmptyState
                      title="No browser data"
                      description="Browser stats will appear here."
                    />
                  ) : (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Browser</TableCell>
                            <TableCell align="right">Visitors</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {data.browsers.map((b) => (
                            <TableRow key={b.label}>
                              <TableCell>{b.label}</TableCell>
                              <TableCell align="right">{b.visitors}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Stack>
      )}
    </Stack>
  );
}
