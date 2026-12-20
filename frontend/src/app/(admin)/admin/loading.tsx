import Grid from "@mui/material/Grid";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";

export default function AdminLoadingPage() {
  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Skeleton variant="text" width={240} height={38} />
        <Skeleton variant="text" width={360} height={22} />
      </Stack>

      <Grid container spacing={2.5}>
        {[1, 2, 3, 4].map((item) => (
          <Grid key={item} size={{ xs: 12, sm: 6, lg: 3 }}>
            <Skeleton variant="rounded" height={128} />
          </Grid>
        ))}
      </Grid>

      <Skeleton variant="rounded" height={320} />
    </Stack>
  );
}
