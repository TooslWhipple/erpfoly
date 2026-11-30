import { useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { X } from "lucide-react";
import numeral from "numeral";
import type { BranchKpiRankingRow } from "@/types/executive-dashboard.types";
import { DashboardCard, RankBadge } from "./styles";

interface BranchKpiRankingTableProps {
  rows: BranchKpiRankingRow[];
  loading?: boolean;
}

const PREVIEW_LIMIT = 7;

function RankingTableContent({ rows }: { rows: BranchKpiRankingRow[] }) {
  return (
    <Table size="medium">
      <TableHead>
        <TableRow>
          <TableCell>
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              RANKING
            </Typography>
          </TableCell>
          <TableCell>
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              SUCURSAL
            </Typography>
          </TableCell>
          <TableCell align="right">
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              VENTAS
            </Typography>
          </TableCell>
          <TableCell align="right">
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              MARGEN
            </Typography>
          </TableCell>
          <TableCell align="right">
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              COBRANZA
            </Typography>
          </TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.branchId} hover>
            <TableCell>
              <RankBadge $top={row.rank === 1}>{row.rank}</RankBadge>
            </TableCell>
            <TableCell>
              <Typography variant="body2" fontWeight={500} noWrap>
                {row.branchName}
              </Typography>
            </TableCell>
            <TableCell align="right">
              <Typography variant="body2" fontWeight={600}>
                {numeral(row.sales).format("$0,0")}
              </Typography>
            </TableCell>
            <TableCell align="right">
              <Typography variant="body2" fontWeight={600} color="success.main">
                {row.marginPercent.toFixed(1)}%
              </Typography>
            </TableCell>
            <TableCell align="right">
              <Typography variant="body2" fontWeight={500}>
                {row.collectionPercent}%
              </Typography>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function BranchKpiRankingTable({
  rows,
  loading = false,
}: BranchKpiRankingTableProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const previewRows = rows.slice(0, PREVIEW_LIMIT);

  return (
    <DashboardCard>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        mb={1.5}
      >
        <Typography variant="h6" fontWeight={600}>
          KPI por Sucursal
        </Typography>
        <Button
          variant="text"
          size="small"
          onClick={() => setModalOpen(true)}
          disabled={loading || rows.length === 0}
        >
          Ver todas
        </Button>
      </Stack>

      {loading ? (
        <Stack spacing={1.25}>
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} variant="rounded" height={40} />
          ))}
        </Stack>
      ) : rows.length === 0 ? (
        <Stack py={4} alignItems="center">
          <Typography variant="body2" color="text.secondary">
            Sin datos de sucursales para este periodo.
          </Typography>
        </Stack>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <RankingTableContent rows={previewRows} />
        </div>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <Typography variant="h6" fontWeight={600}>
              KPI por Sucursal ({rows.length})
            </Typography>
            <IconButton
              size="small"
              onClick={() => setModalOpen(false)}
              aria-label="Cerrar"
            >
              <X size={18} />
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <RankingTableContent rows={rows} />
        </DialogContent>
      </Dialog>
    </DashboardCard>
  );
}
