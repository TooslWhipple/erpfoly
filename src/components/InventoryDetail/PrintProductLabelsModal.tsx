"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import { Minus, Plus, TriangleAlert } from "lucide-react";
import numeral from "numeral";
import { SideModal } from "@/components";
import { PrinterSetupDialog } from "@/components/printing";
import {
  PrinterNotConfiguredError,
  useLabelPrinter,
} from "@/hooks/printing/useLabelPrinter";
import { getProductById } from "@/services/productos.service";
import {
  getEtiquetaVentaPromotions,
  type EtiquetaVentaPromotionOption,
} from "@/services/labels.service";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import { RED_PAPER_PRINT_WARNING } from "@/lib/product-end-of-life";
import {
  DiscountAmount,
  FinalPriceRow,
  PrintButton,
  ProductCard,
  ProductThumb,
  QuantityRow,
  QuantityValue,
  StepperButton,
  StepperControl,
  SummaryRow,
  SummarySection,
} from "./PrintProductLabelsModal.styles";

const MAX_LABEL_QUANTITY = 200;
const NONE_PROMO_ID = "none";
/** Printed when the promotion has no credit terms (backend default). */
const DEFAULT_CREDIT_TERM_MONTHS = 12;

/** Same rounding as the label PDF mapper so preview and print match. */
function roundMoney(amount: number): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  return Math.round(safe * 100) / 100;
}

function computePromotionalPrice(
  basePrice: number,
  discountRatePercent: number,
): number {
  const clamped = Math.min(100, Math.max(0, discountRatePercent));
  return roundMoney(basePrice * (1 - clamped / 100));
}

function formatPercent(value: number): string {
  return `${numeral(value).format("0,0.[00]")}%`;
}

function formatMonths(months: number[]): string {
  const unique = [...new Set(months)].sort((a, b) => a - b);
  if (unique.length === 0) return "";
  if (unique.length === 1) return `${unique[0]} meses`;
  const head = unique.slice(0, -1).join(", ");
  return `${head} y ${unique[unique.length - 1]} meses`;
}

function promotionOptionLabel(promo: EtiquetaVentaPromotionOption): string {
  return promo.discountRate > 0
    ? `${promo.name} (${formatPercent(promo.discountRate)})`
    : promo.name;
}

function resolveProductImage(
  images: Array<{ previewUrl?: string | null; imageUrl?: string }> | undefined,
): string | null {
  if (!images?.length) return null;
  for (const img of images) {
    const url = img.previewUrl ?? img.imageUrl;
    if (url?.trim()) return url.trim();
  }
  return null;
}

export interface PrintProductLabelsModalProps {
  open: boolean;
  onClose: () => void;
  productId: number;
  productName: string;
  productSku: string;
  /** Discontinued products print the liquidation tag, which goes on red paper. */
  isDiscontinued: boolean;
  imageUrl?: string | null;
  /** Branch used to filter branch-restricted promotions; omit for any configured branch. */
  branchId?: number | null;
}

export function PrintProductLabelsModal({
  open,
  onClose,
  productId,
  productName,
  productSku,
  isDiscontinued,
  imageUrl: imageUrlProp,
  branchId = null,
}: PrintProductLabelsModalProps) {
  const showError = useSnackbarStore((s) => s.showError);
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const {
    isConfigured,
    acknowledgePrinterSetup,
    printerProfile,
    printEtiquetaVenta,
    status: printStatus,
  } = useLabelPrinter();

  const [quantity, setQuantity] = useState(1);
  const [selectedPromoKey, setSelectedPromoKey] = useState<string>(NONE_PROMO_ID);
  const [promotions, setPromotions] = useState<EtiquetaVentaPromotionOption[]>(
    [],
  );
  const [resolvedImage, setResolvedImage] = useState<string | null>(
    imageUrlProp ?? null,
  );
  /** Same price the PDF prints; comes from the backend, not recomputed here. */
  const [shelfListPrice, setShelfListPrice] = useState(0);
  const [loadingPromos, setLoadingPromos] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [printerSetupOpen, setPrinterSetupOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!open) return;

    setQuantity(1);
    setSelectedPromoKey(NONE_PROMO_ID);
    setResolvedImage(imageUrlProp ?? null);
    setShelfListPrice(0);
    setPromotions([]);
    setLoadFailed(false);
    setLoadingPromos(true);

    let cancelled = false;
    void (async () => {
      try {
        const data = await getEtiquetaVentaPromotions(productId, branchId);
        if (cancelled) return;
        setShelfListPrice(data.shelfListPrice);
        setPromotions(data.promotions);
      } catch {
        if (cancelled) return;
        setPromotions([]);
        setLoadFailed(true);
      } finally {
        if (!cancelled) setLoadingPromos(false);
      }
    })();

    if (!imageUrlProp) {
      void (async () => {
        try {
          const result = await getProductById(productId);
          if (!cancelled && result.data) {
            setResolvedImage(resolveProductImage(result.data.images));
          }
        } catch {
          // The label can be printed without a thumbnail.
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [open, productId, branchId, imageUrlProp]);

  const selectedPromotion = useMemo(() => {
    if (selectedPromoKey === NONE_PROMO_ID) return null;
    const id = Number(selectedPromoKey);
    return promotions.find((p) => p.promotionId === id) ?? null;
  }, [selectedPromoKey, promotions]);

  const roundedListPrice = roundMoney(Math.max(0, shelfListPrice));
  const discountRate = selectedPromotion?.discountRate ?? 0;
  const finalPrice = selectedPromotion
    ? computePromotionalPrice(roundedListPrice, discountRate)
    : roundedListPrice;
  const discountAmount = Math.max(0, roundMoney(roundedListPrice - finalPrice));

  const creditTerms = useMemo(() => {
    if (!selectedPromotion) return null;
    const advanceRate = Math.max(0, selectedPromotion.advanceRate);
    const printedMonths = Math.max(
      1,
      selectedPromotion.creditTermMonths[0] ?? DEFAULT_CREDIT_TERM_MONTHS,
    );
    const downPaymentAmount = roundMoney(
      roundedListPrice * (advanceRate / 100),
    );
    const installmentAmount = roundMoney(
      (roundedListPrice - downPaymentAmount) / printedMonths,
    );
    return {
      advanceRate,
      monthsLabel: formatMonths(selectedPromotion.creditTermMonths),
      printedMonths,
      downPaymentAmount,
      installmentAmount,
    };
  }, [selectedPromotion, roundedListPrice]);

  const decrement = () => setQuantity((q) => Math.max(1, q - 1));
  const increment = () =>
    setQuantity((q) => Math.min(MAX_LABEL_QUANTITY, q + 1));

  const runPrint = useCallback(async () => {
    setPrinting(true);
    try {
      await printEtiquetaVenta({
        productId,
        quantity,
        promotionId: selectedPromotion?.promotionId ?? null,
        branchId,
      });
      showSuccess(
        quantity === 1
          ? "Etiqueta enviada a impresión"
          : `${quantity} etiquetas enviadas a impresión`,
      );
      onClose();
    } catch (err) {
      if (err instanceof PrinterNotConfiguredError) {
        setPrinterSetupOpen(true);
        return;
      }
      showError(
        err instanceof Error
          ? err.message
          : "No se pudieron imprimir las etiquetas",
      );
    } finally {
      setPrinting(false);
    }
  }, [
    printEtiquetaVenta,
    productId,
    quantity,
    selectedPromotion,
    branchId,
    showSuccess,
    showError,
    onClose,
  ]);

  const handlePrintClick = () => {
    if (!isConfigured) {
      setPrinterSetupOpen(true);
      return;
    }
    void runPrint();
  };

  const handlePrinterSetupConfirm = () => {
    acknowledgePrinterSetup();
    setPrinterSetupOpen(false);
    void runPrint();
  };

  const handleClose = () => {
    if (printing || printStatus === "fetching" || printStatus === "printing") {
      return;
    }
    onClose();
  };

  const isBusy =
    printing || printStatus === "fetching" || printStatus === "printing";

  return (
    <>
      <SideModal
        open={open}
        onClose={handleClose}
        title="Imprimir etiquetas"
        description="Configura cantidad de etiquetas a imprimir."
        maxWidth="md"
        disableClose={isBusy}
        headerActionsPosition="top"
        headerActions={
          <PrintButton
            variant="contained"
            color="primary"
            onClick={handlePrintClick}
            disabled={isBusy || loadingPromos}
            startIcon={
              isBusy ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
          >
            Imprimir etiquetas
          </PrintButton>
        }
        contentSx={{ gap: 3 }}
      >
        <ProductCard>
          <ProductThumb>
            {resolvedImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolvedImage} alt={productName} />
            ) : (
              <Typography variant="caption" color="text.secondary">
                Sin imagen
              </Typography>
            )}
          </ProductThumb>
          <Stack spacing={0.25} minWidth={0}>
            <Typography variant="subtitle1" fontWeight={600} noWrap>
              {productName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              SKU: {productSku}
            </Typography>
          </Stack>
        </ProductCard>

        {isDiscontinued && (
          <Alert severity="warning" icon={<TriangleAlert size={20} />}>
            <strong>Atención:</strong> {RED_PAPER_PRINT_WARNING}
          </Alert>
        )}

        <QuantityRow>
          <Stack spacing={0.25}>
            <Typography variant="subtitle2" fontWeight={600}>
              Cantidad de etiquetas
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Copias listas para impresión
            </Typography>
          </Stack>
          <StepperControl>
            <StepperButton
              aria-label="Disminuir cantidad"
              onClick={decrement}
              disabled={quantity <= 1 || isBusy}
            >
              <Minus size={16} />
            </StepperButton>
            <QuantityValue>{quantity}</QuantityValue>
            <StepperButton
              aria-label="Aumentar cantidad"
              onClick={increment}
              disabled={quantity >= MAX_LABEL_QUANTITY || isBusy}
            >
              <Plus size={16} />
            </StepperButton>
          </StepperControl>
        </QuantityRow>

        {loadingPromos ? (
          <Stack direction="row" alignItems="center" spacing={1}>
            <CircularProgress size={16} />
            <Typography variant="body2" color="text.secondary">
              Consultando precio y promociones vigentes…
            </Typography>
          </Stack>
        ) : loadFailed ? (
          <Alert severity="warning">
            No se pudo consultar el precio ni las promociones. Puedes imprimir
            con el precio de lista vigente; la etiqueta lo calcula al generarse.
          </Alert>
        ) : promotions.length > 0 ? (
          <FormControl fullWidth size="small" disabled={isBusy}>
            <InputLabel id="print-labels-promotion-label">
              Promoción a aplicar
            </InputLabel>
            <Select
              labelId="print-labels-promotion-label"
              label="Promoción a aplicar"
              value={selectedPromoKey}
              onChange={(e) => setSelectedPromoKey(String(e.target.value))}
            >
              <MenuItem value={NONE_PROMO_ID}>
                Sin promoción (Precio de lista)
              </MenuItem>
              {promotions.map((promo) => (
                <MenuItem
                  key={promo.promotionId}
                  value={String(promo.promotionId)}
                >
                  {promotionOptionLabel(promo)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No hay promociones activas para este artículo.
          </Typography>
        )}

        <SummarySection>
          <SummaryRow>
            <Typography variant="body2" color="text.secondary">
              Precio original
            </Typography>
            <Typography variant="body2" fontWeight={600}>
              {loadingPromos || loadFailed
                ? "—"
                : numeral(roundedListPrice).format("$0,0.00")}
            </Typography>
          </SummaryRow>
          {discountRate > 0 && (
            <SummaryRow>
              <Typography variant="body2" color="text.secondary">
                {`Descuento aplicado (${formatPercent(discountRate)})`}
              </Typography>
              <DiscountAmount variant="body2">
                -{numeral(discountAmount).format("$0,0.00")}
              </DiscountAmount>
            </SummaryRow>
          )}
          {creditTerms && (
            <>
              <SummaryRow>
                <Typography variant="body2" color="text.secondary">
                  {`Enganche (${formatPercent(creditTerms.advanceRate)})`}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {numeral(creditTerms.downPaymentAmount).format("$0,0.00")}
                </Typography>
              </SummaryRow>
              {creditTerms.monthsLabel && (
                <SummaryRow>
                  <Typography variant="body2" color="text.secondary">
                    Plazos disponibles
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {creditTerms.monthsLabel}
                  </Typography>
                </SummaryRow>
              )}
              <SummaryRow>
                <Typography variant="body2" color="text.secondary">
                  {`Mensualidad en etiqueta (${creditTerms.printedMonths} meses)`}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {numeral(creditTerms.installmentAmount).format("$0,0.00")}
                </Typography>
              </SummaryRow>
            </>
          )}
          <FinalPriceRow>
            <Stack spacing={0.25}>
              <Typography variant="subtitle1" fontWeight={700}>
                Precio final por etiqueta
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {selectedPromotion
                  ? `Con promoción ${selectedPromotion.name}`
                  : "Precio de lista"}
              </Typography>
            </Stack>
            <Typography variant="h5" fontWeight={700}>
              {loadingPromos || loadFailed
                ? "—"
                : numeral(finalPrice).format("$0,0.00")}
            </Typography>
          </FinalPriceRow>
        </SummarySection>
      </SideModal>

      <PrinterSetupDialog
        open={printerSetupOpen}
        onClose={() => setPrinterSetupOpen(false)}
        onConfirm={handlePrinterSetupConfirm}
        printerProfile={printerProfile}
      />
    </>
  );
}
