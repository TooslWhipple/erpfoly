"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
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
  autoSelectedPromotionId,
  computePreview,
  partitionPromotions,
} from "@/lib/etiquetaVentaPricing";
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

function findPromotion(
  promotions: EtiquetaVentaPromotionOption[],
  promotionId: number | null,
): EtiquetaVentaPromotionOption | null {
  if (promotionId == null) return null;
  return promotions.find((promo) => promo.promotionId === promotionId) ?? null;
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
  const [skipPromotions, setSkipPromotions] = useState(false);
  const [selectedCreditId, setSelectedCreditId] = useState<number | null>(null);
  const [selectedContadoId, setSelectedContadoId] = useState<number | null>(
    null,
  );
  const [promotions, setPromotions] = useState<EtiquetaVentaPromotionOption[]>(
    [],
  );
  const [resolvedImage, setResolvedImage] = useState<string | null>(
    imageUrlProp ?? null,
  );
  /** Same price the PDF prints; comes from the backend, not recomputed here. */
  const [shelfListPrice, setShelfListPrice] = useState(0);
  const [loadingPromos, setLoadingPromos] = useState(open);
  const [loadFailed, setLoadFailed] = useState(false);
  const [printerSetupOpen, setPrinterSetupOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  const { credit: creditPromotions, contado: contadoPromotions } = useMemo(
    () => partitionPromotions(promotions),
    [promotions],
  );

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    void (async () => {
      try {
        const data = await getEtiquetaVentaPromotions(productId, branchId);
        if (cancelled) return;
        const partitioned = partitionPromotions(data.promotions);
        setShelfListPrice(data.shelfListPrice);
        setPromotions(data.promotions);
        setSelectedCreditId(autoSelectedPromotionId(partitioned.credit));
        setSelectedContadoId(autoSelectedPromotionId(partitioned.contado));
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

  const selectedCredit = skipPromotions
    ? null
    : findPromotion(creditPromotions, selectedCreditId);
  const selectedContado = skipPromotions
    ? null
    : findPromotion(contadoPromotions, selectedContadoId);

  const preview = computePreview(
    shelfListPrice,
    selectedCredit,
    selectedContado,
  );

  const needsCreditChoice =
    !skipPromotions &&
    !loadFailed &&
    creditPromotions.length >= 2 &&
    selectedCreditId == null;
  const needsContadoChoice =
    !skipPromotions &&
    !loadFailed &&
    contadoPromotions.length >= 2 &&
    selectedContadoId == null;
  const missingPromotionChoice = needsCreditChoice || needsContadoChoice;

  const decrement = () => setQuantity((q) => Math.max(1, q - 1));
  const increment = () =>
    setQuantity((q) => Math.min(MAX_LABEL_QUANTITY, q + 1));

  const runPrint = useCallback(async () => {
    setPrinting(true);
    try {
      await printEtiquetaVenta({
        productId,
        quantity,
        cashPromotionId: skipPromotions ? null : selectedContadoId,
        creditPromotionId: skipPromotions ? null : selectedCreditId,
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
    skipPromotions,
    selectedContadoId,
    selectedCreditId,
    branchId,
    showSuccess,
    showError,
    onClose,
  ]);

  const handlePrintClick = () => {
    if (missingPromotionChoice) {
      showError("Elige la promoción de cada método de pago antes de imprimir.");
      return;
    }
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

  const restoreAutomaticPromotions = () => {
    setSkipPromotions(false);
    setSelectedCreditId(autoSelectedPromotionId(creditPromotions));
    setSelectedContadoId(autoSelectedPromotionId(contadoPromotions));
  };

  const isBusy =
    printing || printStatus === "fetching" || printStatus === "printing";

  const appliedNames = [selectedCredit?.name, selectedContado?.name].filter(
    Boolean,
  );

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
          <Stack spacing={1.5}>
            {!skipPromotions && creditPromotions.length >= 2 && (
              <FormControl fullWidth size="small" disabled={isBusy}>
                <InputLabel id="print-labels-credit-promotion-label">
                  Promoción de crédito
                </InputLabel>
                <Select
                  labelId="print-labels-credit-promotion-label"
                  label="Promoción de crédito"
                  value={selectedCreditId != null ? String(selectedCreditId) : ""}
                  onChange={(e) => setSelectedCreditId(Number(e.target.value))}
                >
                  {creditPromotions.map((promo) => (
                    <MenuItem
                      key={promo.promotionId}
                      value={String(promo.promotionId)}
                    >
                      {promotionOptionLabel(promo)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {!skipPromotions && contadoPromotions.length >= 2 && (
              <FormControl fullWidth size="small" disabled={isBusy}>
                <InputLabel id="print-labels-cash-promotion-label">
                  Promoción de contado
                </InputLabel>
                <Select
                  labelId="print-labels-cash-promotion-label"
                  label="Promoción de contado"
                  value={
                    selectedContadoId != null ? String(selectedContadoId) : ""
                  }
                  onChange={(e) => setSelectedContadoId(Number(e.target.value))}
                >
                  {contadoPromotions.map((promo) => (
                    <MenuItem
                      key={promo.promotionId}
                      value={String(promo.promotionId)}
                    >
                      {promotionOptionLabel(promo)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {!skipPromotions &&
              creditPromotions.length < 2 &&
              contadoPromotions.length < 2 && (
                <Typography variant="body2" color="text.secondary">
                  {appliedNames.length > 0
                    ? `Promociones aplicadas: ${appliedNames.join(" y ")}.`
                    : "No hay promociones activas para este artículo."}
                </Typography>
              )}
            {skipPromotions ? (
              <Button
                variant="text"
                size="small"
                onClick={restoreAutomaticPromotions}
                disabled={isBusy}
                sx={{ alignSelf: "flex-start", textTransform: "none" }}
              >
                Volver a aplicar promociones vigentes
              </Button>
            ) : (
              <Button
                variant="text"
                size="small"
                onClick={() => {
                  setSkipPromotions(true);
                  setSelectedCreditId(null);
                  setSelectedContadoId(null);
                }}
                disabled={isBusy}
                sx={{ alignSelf: "flex-start", textTransform: "none" }}
              >
                Sin promociones (precio de lista)
              </Button>
            )}
          </Stack>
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
                : numeral(preview.listPrice).format("$0,0.00")}
            </Typography>
          </SummaryRow>
          {preview.discountRate > 0 && (
            <SummaryRow>
              <Typography variant="body2" color="text.secondary">
                {`Descuento de contado (${formatPercent(preview.discountRate)})`}
              </Typography>
              <DiscountAmount variant="body2">
                -{numeral(preview.discountAmount).format("$0,0.00")}
              </DiscountAmount>
            </SummaryRow>
          )}
          {!loadingPromos && !loadFailed && (
            <>
              <SummaryRow>
                <Typography variant="body2" color="text.secondary">
                  {`Enganche (${formatPercent(preview.advanceRate)})`}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {numeral(preview.downPaymentAmount).format("$0,0.00")}
                </Typography>
              </SummaryRow>
              {selectedCredit && selectedCredit.creditTermMonths.length > 0 && (
                <SummaryRow>
                  <Typography variant="body2" color="text.secondary">
                    Plazos disponibles
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatMonths(selectedCredit.creditTermMonths)}
                  </Typography>
                </SummaryRow>
              )}
              <SummaryRow>
                <Typography variant="body2" color="text.secondary">
                  {`Mensualidad en etiqueta (${preview.printedMonths} meses)`}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {numeral(preview.installmentAmount).format("$0,0.00")}
                </Typography>
              </SummaryRow>
              {preview.validityLabel && (
                <SummaryRow>
                  <Typography variant="body2" color="text.secondary">
                    Vigencia
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {preview.validityLabel}
                  </Typography>
                </SummaryRow>
              )}
            </>
          )}
          <FinalPriceRow>
            <Stack spacing={0.25}>
              <Typography variant="subtitle1" fontWeight={700}>
                Precio final por etiqueta
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {selectedContado
                  ? `Contado con ${selectedContado.name}`
                  : "Precio de lista"}
              </Typography>
            </Stack>
            <Typography variant="h5" fontWeight={700}>
              {loadingPromos || loadFailed
                ? "—"
                : numeral(preview.cashPrice).format("$0,0.00")}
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
