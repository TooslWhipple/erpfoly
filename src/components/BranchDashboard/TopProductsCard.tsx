import { Stack, Typography } from "@mui/material";
import { ImageOff } from "lucide-react";
import type { BranchDashboardResponse } from "@/types/branchDashboard.types";
import { formatMoney, formatMoneyCompact } from "@/utils/branchDashboard";
import {
  DashboardCard,
  EmptyText,
  ProductThumb,
  ProductThumbPlaceholder,
} from "./styles";

export interface TopProductsCardProps {
  products: BranchDashboardResponse["topProducts"];
}

export function TopProductsCard({ products }: TopProductsCardProps) {
  return (
    <DashboardCard>
      <Typography variant="h6">Top Artículos Sucursal</Typography>

      {products.length === 0 ? (
        <EmptyText>Sin ventas en el periodo.</EmptyText>
      ) : (
        <Stack spacing={1.5} component="ol" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {products.map((product) => (
            <Stack
              key={product.productId}
              component="li"
              direction="row"
              alignItems="center"
              gap={1.5}
              minWidth={0}
            >
              {product.imageUrl ? (
                <ProductThumb src={product.imageUrl} alt={product.name} loading="lazy" />
              ) : (
                <ProductThumbPlaceholder aria-hidden>
                  <ImageOff size={16} />
                </ProductThumbPlaceholder>
              )}
              <Stack minWidth={0} flex={1}>
                <Typography variant="body2" fontWeight={600} noWrap title={product.name}>
                  {product.name}
                </Typography>
                <Typography variant="caption" noWrap>
                  {product.quantity} {product.quantity === 1 ? "pza" : "pzas"} · {product.sku}
                </Typography>
              </Stack>
              <Typography
                variant="body2"
                fontWeight={600}
                title={formatMoney(product.amount)}
                sx={{ flexShrink: 0 }}
              >
                {formatMoneyCompact(product.amount)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </DashboardCard>
  );
}
