import { useMemo, useState } from "react";
import { Avatar, Skeleton, Stack, Switch, Typography } from "@mui/material";
import { Package } from "lucide-react";
import numeral from "numeral";
import type { TopProductItem } from "@/types/executive-dashboard.types";
import { DashboardCard } from "./styles";

interface TopProductsWidgetProps {
  items: TopProductItem[];
  loading?: boolean;
}

export function TopProductsWidget({
  items,
  loading = false,
}: TopProductsWidgetProps) {
  const [showAmount, setShowAmount] = useState(false);

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) =>
      showAmount ? b.amount - a.amount : b.quantity - a.quantity,
    );
  }, [items, showAmount]);

  return (
    <DashboardCard>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1}
        mb={2}
      >
        <Typography variant="h6" fontWeight={600}>
          Top Productos
        </Typography>

        <Stack direction="row" spacing={0.75} alignItems="center">
          <Typography
            variant="caption"
            fontWeight={!showAmount ? 700 : 500}
            color={!showAmount ? "text.primary" : "text.secondary"}
          >
            QTY
          </Typography>
          <Switch
            size="small"
            checked={showAmount}
            onChange={(e) => setShowAmount(e.target.checked)}
            inputProps={{ "aria-label": "Alternar entre cantidad y monto" }}
          />
          <Typography
            variant="caption"
            fontWeight={showAmount ? 700 : 500}
            color={showAmount ? "text.primary" : "text.secondary"}
          >
            AMT
          </Typography>
        </Stack>
      </Stack>

      {loading ? (
        <Stack spacing={1.5}>
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} variant="rounded" height={48} />
          ))}
        </Stack>
      ) : sortedItems.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Sin productos vendidos en este periodo.
        </Typography>
      ) : (
        <Stack spacing={1.75}>
          {sortedItems.map((item) => (
            <Stack
              key={item.productId}
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              spacing={1.5}
            >
              <Stack
                direction="row"
                alignItems="center"
                spacing={1.5}
                minWidth={0}
              >
                <Avatar
                  variant="rounded"
                  src={item.imageUrl ?? undefined}
                  alt={item.name}
                  sx={{ width: 42, height: 42, bgcolor: "grey.100", color: "text.secondary" }}
                >
                  <Package size={18} />
                </Avatar>
                <Stack minWidth={0}>
                  <Typography variant="body2" fontWeight={600} noWrap>
                    {item.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {item.department}
                  </Typography>
                </Stack>
              </Stack>

              <Typography variant="body2" fontWeight={700} flexShrink={0}>
                {showAmount
                  ? numeral(item.amount).format("$0,0")
                  : `${item.quantity} u.`}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </DashboardCard>
  );
}
