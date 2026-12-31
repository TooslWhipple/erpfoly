import {
  Alert,
  Box,
  Chip,
  IconButton,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { AlertTriangle, Trash2 } from "lucide-react";
import NumberSpinner from "@/components/NumberSpinner";
import type { CartItem } from "@/types/ventas.types";
import {
  CartItemCard,
  CartItemThumb,
  PriceField,
  PriceSummaryRow,
  PromotionField,
  saleInputSx,
} from "./styles";
import { lineTotal } from "@/utils/saleCartPricing";
import {
  formatPendingSupplyLabel,
  pendingSupplyBreakdown,
} from "@/utils/saleCartCoverage";
import { saleLifecycleChipLabel } from "@/lib/product-end-of-life";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(value);
}

export function BackorderChip({
  backorderedQuantity,
  quantity,
  sx,
}: {
  backorderedQuantity: number;
  quantity: number;
  sx?: SxProps<Theme>;
}) {
  const { available, pending } = pendingSupplyBreakdown(
    quantity,
    backorderedQuantity,
  );
  if (pending <= 0) return null;

  return (
    <Chip
      icon={<AlertTriangle size={14} />}
      label={formatPendingSupplyLabel(available, pending)}
      size="small"
      color="warning"
      variant="outlined"
      sx={[
        {
          height: 24,
          px: 1,
          gap: 0.75,
          fontSize: "0.75rem",
          fontWeight: 500,
          "& .MuiChip-icon": {
            m: 0,
            width: 14,
            height: 14,
            color: "inherit",
          },
          "& .MuiChip-label": {
            px: 0,
          },
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    />
  );
}

const PENDING_SUPPLY_ALERT_TEXT =
  "Atención: Esta orden contiene artículos 'Por surtir'. La mercancía está pendiente de entrega por el proveedor, lo que comprometerá la fecha de entrega final al cliente.";

export function PendingSupplyAlert({ sx }: { sx?: SxProps<Theme> }) {
  return (
    <Alert severity="warning" sx={sx}>
      {PENDING_SUPPLY_ALERT_TEXT}
    </Alert>
  );
}

export interface SaleCartItemProps {
  item: CartItem;
  isLayaway: boolean;
  isCajeroMode: boolean;
  currentBranchId: number | null;
  /** Techo de cantidad: existencia viva de las fuentes elegidas. */
  qtyMax?: number;
  specialDiscountAmount?: number;
  onRemove: (productId: number) => void;
  onQtyChange: (productId: number, delta: number) => void;
  onPromotionChange: (productId: number, promotionId: number) => void;
}

function CartItemLowRotationDiscount({ item }: { item: CartItem }) {
  if (!item.lowRotation) return null;
  return (
    <PromotionField>
      <Typography variant="caption" color="text.secondary" display="block">
        Baja rotación
      </Typography>
      <Typography variant="body2">
        {item.lowRotation.discountRate}% (-
        {formatCurrency(item.lowRotation.discountAmount)}) · Se aplica siempre
      </Typography>
    </PromotionField>
  );
}

function CartItemPromotionSelect({
  item,
  onChange,
}: {
  item: CartItem;
  onChange: (promotionId: number) => void;
}) {
  const promotions = item.promotions;
  if (!promotions?.length) return null;

  const labelId = `cart-promotion-${item.productId}`;
  return (
    <PromotionField>
      <Typography
        id={labelId}
        variant="caption"
        color="text.secondary"
        display="block"
        mb={0.5}
      >
        Promoción
      </Typography>
      <Select
        fullWidth
        size="small"
        sx={saleInputSx}
        value={item.promotionId ?? promotions[0].id}
        onChange={(event) => onChange(Number(event.target.value))}
        SelectDisplayProps={{ "aria-labelledby": labelId }}
      >
        {promotions.map((promotion, index) => (
          <MenuItem key={promotion.id} value={promotion.id}>
            {promotion.name} · {promotion.discountRate}% (-
            {formatCurrency(promotion.discountAmount)})
            {index === 0 && promotions.length > 1 ? " · Mayor descuento" : ""}
          </MenuItem>
        ))}
      </Select>
    </PromotionField>
  );
}

export function SaleCartItemRow({
  item,
  isLayaway,
  isCajeroMode,
  currentBranchId,
  qtyMax,
  specialDiscountAmount = 0,
  onRemove,
  onQtyChange,
  onPromotionChange,
}: SaleCartItemProps) {
  const branchSrc = item.sources.find(
    (s) => s.sourceType === "branch" && s.quantity > 0,
  );
  const showBranchChip =
    currentBranchId != null &&
    branchSrc != null &&
    branchSrc.branchId !== currentBranchId;

  return (
    <CartItemCard>
      <Stack direction="row" alignItems="flex-start" spacing={1.5}>
        <CartItemThumb
          src={item.imageUrl ?? "/placeholder-product.png"}
          alt={item.productName}
        />
        <Box flex={1} minWidth={0}>
          <Typography variant="caption" color="text.secondary" display="block">
            Código: {item.sku}
          </Typography>
          <Typography
            variant="body2"
            fontWeight={600}
            noWrap
            title={item.productName}
          >
            {item.productName}
          </Typography>
          {item.brandName && (
            <Typography variant="caption" color="text.secondary">
              {item.brandName}
            </Typography>
          )}
          {saleLifecycleChipLabel(item) && (
            <Chip
              size="small"
              color="error"
              label={saleLifecycleChipLabel(item)}
              sx={{ mt: 0.5, height: 20, fontSize: "0.6875rem" }}
            />
          )}
          {showBranchChip && branchSrc && (
            <Chip
              label={branchSrc.label}
              size="small"
              variant="outlined"
              sx={{ mt: 0.5, height: 20, fontSize: "0.6875rem" }}
            />
          )}
        </Box>
        <IconButton
          size="medium"
          disabled={isCajeroMode}
          onClick={() => onRemove(item.productId)}
          sx={{ color: "text.secondary", flexShrink: 0 }}
          aria-label="Eliminar artículo"
        >
          <Trash2 size={18} />
        </IconButton>
      </Stack>

      {isLayaway ? (
        <Stack
          direction="row"
          alignItems="flex-end"
          justifyContent="space-between"
          mt={1.5}
        >
          <PriceField>
            <Typography variant="caption" color="text.secondary" display="block">
              Cantidad
            </Typography>
            <Typography variant="body2" fontWeight={600}>
              {item.quantity}
            </Typography>
          </PriceField>
          <PriceField>
            <Typography variant="caption" color="text.secondary" display="block">
              Total
            </Typography>
            <Typography variant="body2" fontWeight={600}>
              {formatCurrency(item.unitPrice * item.quantity)}
            </Typography>
          </PriceField>
        </Stack>
      ) : (
        <>
          <Stack direction="row" alignItems="center" spacing={2} mt={1.5}>
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                mb={0.5}
              >
                Cantidad
              </Typography>
              <NumberSpinner
                value={item.quantity}
                onChange={(val: number) =>
                  onQtyChange(item.productId, val - item.quantity)
                }
                min={1}
                max={qtyMax ?? item.quantity}
                size="small"
                iconSize={13}
                disabled={isCajeroMode}
              />
            </Box>
          </Stack>
          <PriceSummaryRow>
            <PriceField>
              <Typography variant="caption" color="text.secondary" display="block">
                Precio original
              </Typography>
              <Typography variant="body2" fontWeight={500}>
                {formatCurrency(item.originalPrice)}
              </Typography>
            </PriceField>
            <PriceField>
              {item.discountAmount > 0 && specialDiscountAmount > 0 ? (
                <Stack spacing={0.75}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Promoción
                    </Typography>
                    <Typography variant="body2" fontWeight={500} color="error.main">
                      -{formatCurrency(item.discountAmount)}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Descuento especial
                    </Typography>
                    <Typography variant="body2" fontWeight={500} color="error.main">
                      -{formatCurrency(specialDiscountAmount)}
                    </Typography>
                  </Box>
                </Stack>
              ) : (
                <>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {specialDiscountAmount > 0 ? "Descuento especial" : "Descuento"}
                  </Typography>
                  <Typography variant="body2" fontWeight={500} color="error.main">
                    -{formatCurrency(item.discountAmount + specialDiscountAmount)}
                  </Typography>
                </>
              )}
            </PriceField>
            <PriceField>
              <Typography variant="caption" color="text.secondary" display="block">
                Total
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {formatCurrency(lineTotal(item) - specialDiscountAmount)}
              </Typography>
            </PriceField>
          </PriceSummaryRow>
        </>
      )}

      {!isCajeroMode && (
        <>
          <CartItemLowRotationDiscount item={item} />
          <CartItemPromotionSelect
            item={item}
            onChange={(promotionId) =>
              onPromotionChange(item.productId, promotionId)
            }
          />
        </>
      )}

      <BackorderChip
        backorderedQuantity={item.backorderedQuantity}
        quantity={item.quantity}
        sx={{ mt: 1 }}
      />
    </CartItemCard>
  );
}
