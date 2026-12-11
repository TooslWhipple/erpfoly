import {
  Box,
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
import { StatusChip } from "@/components/StatusChip";
import {
  formatMoney,
  initials,
  performanceChipVariant,
} from "@/utils/branchDashboard";
import { CardHeader, DashboardCard, EmptyText, SellerAvatar } from "./styles";
import type { AvatarTone } from "./styles";

export interface TopSellersCardProps {
  sellers: BranchDashboardResponse["topSellers"];
}

const AVATAR_TONES: AvatarTone[] = ["info", "nuevo", "pending", "default"];
const CONVERSION_HINT =
  "Cotizaciones del vendedor en esta sucursal y periodo que se convirtieron en venta.";
const PERFORMANCE_HINT =
  "Ventas contra su meta mensual, prorrateada a los días del periodo. Sobresaliente desde 100 %, Bueno desde 80 % y Regular desde 50 %.";

function HeaderWithHint({ label, hint }: { label: string; hint: string }) {
  const theme = useTheme();
  return (
    <Tooltip title={hint} placement="top">
      <Stack direction="row" alignItems="center" gap={0.5} component="span">
        {label}
        <Info size={12} color={theme.palette.text.secondary} aria-hidden />
      </Stack>
    </Tooltip>
  );
}

type Seller = BranchDashboardResponse["topSellers"][number];

/** Badge of goal attainment, with the goal and progress on hover. */
function PerformanceBadge({ seller }: { seller: Seller }) {
  return (
    <Tooltip
      title={
        seller.goal != null
          ? `Meta del periodo: ${formatMoney(seller.goal)} · Avance ${seller.attainmentPercent?.toLocaleString("es-MX", { maximumFractionDigits: 1 })} %`
          : "Sin meta registrada para este periodo"
      }
      placement="left"
    >
      <span style={{ display: "inline-flex" }}>
        <StatusChip
          size="small"
          variant={performanceChipVariant(seller.performance.level)}
          label={seller.performance.label}
        />
      </span>
    </Tooltip>
  );
}

export function TopSellersCard({ sellers }: TopSellersCardProps) {
  const theme = useTheme();
  // On phones only name and sales fit as columns; the badge goes under the sales.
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
                      <HeaderWithHint label="Conversión" hint={CONVERSION_HINT} />
                    </TableCell>
                    <TableCell sx={{ ...headCell, pr: 2.5 }} align="right">
                      <HeaderWithHint label="Rendimiento" hint={PERFORMANCE_HINT} />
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
                    <Typography variant="caption" component="div">
                      {seller.tickets} {seller.tickets === 1 ? "venta" : "ventas"}
                    </Typography>
                    {compact && (
                      <Box sx={{ mt: 0.5 }}>
                        <PerformanceBadge seller={seller} />
                      </Box>
                    )}
                  </TableCell>
                  {!compact && (
                    <TableCell sx={bodyCell}>
                      <Typography
                        variant="body2"
                        color={seller.conversionPercent != null ? "text.primary" : "text.secondary"}
                      >
                        {seller.conversionPercent != null
                          ? `${seller.conversionPercent.toLocaleString("es-MX", { maximumFractionDigits: 1 })} %`
                          : "—"}
                      </Typography>
                    </TableCell>
                  )}
                  {!compact && (
                    <TableCell sx={{ ...bodyCell, pr: 2.5 }} align="right">
                      <PerformanceBadge seller={seller} />
                    </TableCell>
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
