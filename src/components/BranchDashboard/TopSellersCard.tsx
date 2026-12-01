import {
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Info } from "lucide-react";
import type { BranchDashboardResponse } from "@/types/branchDashboard.types";
import { formatMoney, initials } from "@/utils/branchDashboard";
import { CardHeader, DashboardCard, EmptyText, SellerAvatar } from "./styles";
import type { AvatarTone } from "./styles";

export interface TopSellersCardProps {
  sellers: BranchDashboardResponse["topSellers"];
}

const AVATAR_TONES: AvatarTone[] = ["info", "nuevo", "pending", "default"];
const PENDING_METRIC = "Se mostrará cuando se defina cómo se calcula.";

function PendingHeader({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <Tooltip title={PENDING_METRIC} placement="top">
      <Stack direction="row" alignItems="center" gap={0.5} component="span">
        {label}
        <Info size={12} color={theme.palette.text.secondary} aria-hidden />
      </Stack>
    </Tooltip>
  );
}

export function TopSellersCard({ sellers }: TopSellersCardProps) {
  const theme = useTheme();
  // On phones only name and sales fit; the pending metrics come back from sm up.
  const compact = useMediaQuery(theme.breakpoints.down("sm"));
  const headCell = {
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: "0.04em",
    textTransform: "uppercase" as const,
    color: theme.palette.text.secondary,
    backgroundColor: theme.palette.background.content,
    borderBottom: `1px solid ${theme.palette.app.borderLight}`,
    whiteSpace: "nowrap" as const,
  };
  const bodyCell = { borderBottom: `1px solid ${theme.palette.app.borderLight}` };

  return (
    <DashboardCard sx={{ px: 0, pb: 1 }}>
      <CardHeader sx={{ px: 2.5 }}>
        <Typography variant="h6">Vendedores Destacados</Typography>
        <Typography
          variant="caption"
          sx={{ color: theme.palette.primary.main, fontWeight: 600, flexShrink: 0 }}
        >
          TOP 5 DEL PERIODO
        </Typography>
      </CardHeader>

      {sellers.length === 0 ? (
        <EmptyText sx={{ px: 2.5 }}>
          Sin ventas con vendedor registrado en el periodo.
        </EmptyText>
      ) : (
        <TableContainer>
          <Table size="small" aria-label="Vendedores destacados">
            <TableHead>
              <TableRow>
                <TableCell sx={{ ...headCell, pl: 2.5 }}>Vendedor</TableCell>
                <TableCell sx={compact ? { ...headCell, pr: 2.5 } : headCell}>
                  Ventas totales
                </TableCell>
                {!compact && (
                  <>
                    <TableCell sx={headCell}>
                      <PendingHeader label="Conversión" />
                    </TableCell>
                    <TableCell sx={{ ...headCell, pr: 2.5 }} align="right">
                      <PendingHeader label="Rendimiento" />
                    </TableCell>
                  </>
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {sellers.map((seller, index) => (
                <TableRow key={seller.userId} sx={{ height: 56 }}>
                  <TableCell sx={{ ...bodyCell, pl: 2.5, minWidth: 160 }}>
                    <Stack direction="row" alignItems="center" gap={1.5} minWidth={0}>
                      <SellerAvatar $tone={AVATAR_TONES[index % AVATAR_TONES.length]}>
                        {initials(seller.name)}
                      </SellerAvatar>
                      <Typography variant="body2" fontWeight={500}>
                        {seller.name}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell
                    sx={{ ...bodyCell, whiteSpace: "nowrap", ...(compact ? { pr: 2.5 } : {}) }}
                  >
                    <Typography variant="body2">{formatMoney(seller.amount)}</Typography>
                    <Typography variant="caption">
                      {seller.tickets} {seller.tickets === 1 ? "venta" : "ventas"}
                    </Typography>
                  </TableCell>
                  {!compact && (
                    <>
                      <TableCell sx={bodyCell}>
                        <Typography variant="body2" color="text.secondary">
                          {seller.conversionPercent != null
                            ? `${seller.conversionPercent} %`
                            : "—"}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ ...bodyCell, pr: 2.5 }} align="right">
                        <Typography variant="body2" color="text.secondary">
                          —
                        </Typography>
                      </TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </DashboardCard>
  );
}
