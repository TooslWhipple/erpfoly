import { Box, Stack, Typography } from "@mui/material";
import { StatusChip } from "@/components/StatusChip";
import type { BranchDashboardResponse } from "@/types/branchDashboard.types";
import { formatDaysWithoutSale, slowDaysTone } from "@/utils/branchDashboard";
import { DashboardCard, EmptyText, SlowProductRow } from "./styles";

export interface SlowProductsCardProps {
  products: BranchDashboardResponse["slowProducts"];
}

export function SlowProductsCard({ products }: SlowProductsCardProps) {
  return (
    <DashboardCard>
      <Stack spacing={0.25}>
        <Typography variant="h6">Artículos Lentos</Typography>
        <Typography variant="caption">Días desde su última venta en la sucursal</Typography>
      </Stack>

      {products.length === 0 ? (
        <EmptyText>Sin existencias en la sucursal.</EmptyText>
      ) : (
        <Stack spacing={1} component="ol" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {products.map((product) => (
            <SlowProductRow key={product.productId} as="li">
              <Stack minWidth={0}>
                <Typography variant="body2" fontWeight={600} noWrap title={product.name}>
                  {product.name}
                </Typography>
                <Typography variant="caption" noWrap>
                  Stock: {product.stock} {product.stock === 1 ? "pza" : "pzas"} · {product.sku}
                </Typography>
              </Stack>
              <Box sx={{ flexShrink: 0 }}>
                <StatusChip
                  size="small"
                  variant={slowDaysTone(product.daysWithoutSale)}
                  label={formatDaysWithoutSale(product.daysWithoutSale)}
                />
              </Box>
            </SlowProductRow>
          ))}
        </Stack>
      )}
    </DashboardCard>
  );
}
