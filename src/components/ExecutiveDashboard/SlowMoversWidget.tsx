import { Button, Skeleton, Stack, Typography } from "@mui/material";
import { Clock, Download } from "lucide-react";
import { exportSlowMoversCsv } from "@/utils/exportSlowMoversCsv";
import type { SlowMoverItem } from "@/types/executive-dashboard.types";
import { DashboardCard, SlowMoverRowCard } from "./styles";

interface SlowMoversWidgetProps {
  items: SlowMoverItem[];
  loading?: boolean;
}

const CRITICAL_DAYS_THRESHOLD = 120;

export function SlowMoversWidget({
  items,
  loading = false,
}: SlowMoversWidgetProps) {
  const handleDownloadReport = () => {
    exportSlowMoversCsv(items);
  };

  return (
    <DashboardCard>
      <Typography variant="h6" fontWeight={600} mb={2}>
        Productos Lentos
      </Typography>

      {loading ? (
        <Stack spacing={1.5}>
          <Skeleton variant="rounded" height={58} />
          <Skeleton variant="rounded" height={58} />
          <Skeleton variant="rounded" height={38} />
        </Stack>
      ) : (
        <Stack spacing={1.5} flex={1} justifyContent="space-between">
          {items.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No hay productos lentos detectados en este momento.
            </Typography>
          ) : (
            <Stack spacing={1.25}>
              {items.map((item) => {
                const isCritical = item.daysInInventory >= CRITICAL_DAYS_THRESHOLD;
                const daysLabel =
                  item.daysInInventory >= 180
                    ? "180+ días"
                    : `${item.daysInInventory} días`;

                return (
                  <SlowMoverRowCard key={item.productId}>
                    <Stack direction="row" spacing={1.25} alignItems="center" minWidth={0}>
                      <Clock
                        size={16}
                        style={{ flexShrink: 0, color: "#D97706" }}
                      />
                      <Stack minWidth={0}>
                        <Typography variant="body2" fontWeight={600} noWrap>
                          {item.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Stock: {item.stock} unidades
                        </Typography>
                      </Stack>
                    </Stack>

                    <Typography
                      variant="caption"
                      fontWeight={700}
                      color={isCritical ? "error.main" : "warning.main"}
                      flexShrink={0}>
                      {daysLabel}
                    </Typography>
                  </SlowMoverRowCard>
                );
              })}
            </Stack>
          )}

          <Button
            variant="outlined"
            fullWidth
            startIcon={<Download size={16} />}
            onClick={handleDownloadReport}
            disabled={items.length === 0}>
            GENERAR REPORTE DE LIQUIDACIÓN
          </Button>
        </Stack>
      )}
    </DashboardCard>
  );
}
