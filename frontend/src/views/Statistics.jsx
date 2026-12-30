import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { startCase } from "lodash-es";
import { lazy, useEffect, useMemo, useState } from "react";
import { statistics } from "src/api";

const DataGrid = lazy(() => import("@mui/x-data-grid").then((module) => ({ default: module.DataGrid })));

const MODIFIED_NOTE =
  "\"Last Modified\" counts each item once, in the year of its latest edit. \"Edited\" counts items with saved edits in each year; edit history only goes back to 2026, and is kept for 5 years.";

// Each value matches a query in backend/services/statistics.js. Columns are generated from the query results.
const STATISTICS = [
  {
    value: "records_by_year",
    label: "Records by Year",
    description: `Number of records created and modified each year. ${MODIFIED_NOTE}`,
  },
  {
    value: "collections_by_year",
    label: "Collections by Year",
    description: `Number of collections created and modified each year. ${MODIFIED_NOTE}`,
  },
  {
    value: "digitized_by_year",
    label: "Records Digitized by Year",
    description:
      "Number of records first digitized each year. Dates before October 2026 are estimates, based on when the record was last modified at that time.",
  },
];

const getColumns = (rows) =>
  Object.keys(rows[0] || {}).map((field) => ({
    field,
    headerName: startCase(field),
    type: typeof rows[0][field] === "string" ? "string" : "number",
    align: "left",
    headerAlign: "left",
    flex: 1,
    minWidth: 120,
    // Years should not have thousands separators
    ...(field === "year" && { valueFormatter: (value) => (value === null ? "No date" : String(value)) }),
  }));

export default function Statistics() {
  const [type, setType] = useState(STATISTICS[0].value);
  const [result, setResult] = useState({ type: null, rows: [], error: null });

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      let rows = [];
      let error = null;
      try {
        const { data } = await statistics.find({ query: { type, $limit: 1000 } });
        rows = data.map((row, id) => ({ ...row, id }));
      } catch (err) {
        error = err.message;
      }
      if (!cancelled) {
        setResult({ type, rows, error });
      }
    };
    fetchData();
    return () => {
      cancelled = true;
    };
  }, [type]);

  const loading = result.type !== type;
  const rows = useMemo(() => (loading ? [] : result.rows), [loading, result.rows]);
  const columns = useMemo(() => getColumns(rows).filter(({ field }) => field !== "id"), [rows]);
  const { description } = STATISTICS.find(({ value }) => value === type);

  return (
    <Paper className="flex-container" sx={{ p: 0 }}>
      <Tabs value={type} variant="scrollable" scrollButtons="auto" onChange={(_event, value) => setType(value)}>
        {STATISTICS.map(({ value, label }) => (
          <Tab key={value} value={value} label={label} />
        ))}
      </Tabs>
      <Typography variant="body2" sx={{ p: 1, pb: 0, color: "text.secondary" }}>
        {description}
      </Typography>
      <Box className="flex-container" sx={{ p: 1 }}>
        {!loading && result.error ? (
          <Alert severity="error">Unable to load statistics: {result.error}</Alert>
        ) : (
          <DataGrid key={type} rows={rows} columns={columns} loading={loading} density="compact" disableRowSelectionOnClick />
        )}
      </Box>
    </Paper>
  );
}
