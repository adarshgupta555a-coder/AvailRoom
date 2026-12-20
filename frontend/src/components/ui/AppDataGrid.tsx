"use client";

import Box from "@mui/material/Box";
import {
  DataGrid,
  type DataGridProps,
  type GridColDef,
  type GridPaginationModel,
  type GridValidRowModel,
} from "@mui/x-data-grid";

export interface AppDataGridProps<R extends GridValidRowModel> {
  rows: readonly R[];
  columns: readonly GridColDef<R>[];
  loading?: boolean;
  rowCount?: number;
  paginationMode?: "server" | "client";
  paginationModel?: GridPaginationModel;
  onPaginationModelChange?: (model: GridPaginationModel) => void;
  pageSizeOptions?: readonly number[];
  onRowClick?: DataGridProps<R>["onRowClick"];
  getRowId?: DataGridProps<R>["getRowId"];
  autoHeight?: boolean;
}

export function AppDataGrid<R extends GridValidRowModel>({
  rows,
  columns,
  loading = false,
  rowCount,
  paginationMode = "client",
  paginationModel,
  onPaginationModelChange,
  pageSizeOptions = [10, 20, 50, 100],
  onRowClick,
  getRowId,
}: AppDataGridProps<R>) {
  return (
    <Box sx={{ width: "100%", overflowX: "auto" }}>
      <DataGrid
        rows={[...rows]}
        columns={[...columns]}
        loading={loading}
        rowCount={paginationMode === "server" ? rowCount : undefined}
        paginationMode={paginationMode}
        paginationModel={paginationModel}
        onPaginationModelChange={onPaginationModelChange}
        pageSizeOptions={[...pageSizeOptions]}
        onRowClick={onRowClick}
        getRowId={getRowId}
        disableRowSelectionOnClick
        autoHeight
        rowHeight={54}
        columnHeaderHeight={46}
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 3,
          bgcolor: "background.paper",
          minHeight: 300,
          boxShadow: "0 1px 2px 0 rgba(15, 23, 42, 0.03)",
          "& .MuiDataGrid-columnHeaders": {
            bgcolor: "#f8fafc",
            borderBottom: "1px solid",
            borderColor: "divider",
          },
          "& .MuiDataGrid-columnHeaderTitle": {
            fontWeight: 600,
            fontSize: "0.75rem",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            color: "text.secondary",
          },
          "& .MuiDataGrid-cell": {
            display: "flex",
            alignItems: "center",
          },
          "& .MuiDataGrid-row:hover": {
            bgcolor: "rgba(241, 245, 249, 0.7)",
            cursor: onRowClick ? "pointer" : "default",
          },
        }}
      />
    </Box>
  );
}
