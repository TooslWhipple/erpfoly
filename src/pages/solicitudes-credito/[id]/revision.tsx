import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, Button, Typography, Skeleton, Grid, Tooltip, Box } from "@mui/material";
import {
  Breadcrumbs,
  VerticalSidebarTabs,
  ImageViewerModal,
  ApproveCreditModal,
  RejectCreditModal,
  RequestAdditionalInfoModal,
  CreditApplicationStatusCard,
} from "@/components";
import { SectionContent } from "@/components/CreditApplicationDetailSections";
import type { BreadcrumbItem } from "@/components/Breadcrumbs";
import type { VerticalSidebarTabItem } from "@/components/VerticalSidebarTabs";
import type { CreditApplicationDetailSection } from "@/types/solicitud-credito-detail.types";
import { getCreditApplicationById, consultCreditBureau } from "@/services/creditApplications.service";
import { mapCreditApplicationDetailResponseToReviewDetail } from "@/lib/creditApplicationReviewDetailMapper";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import {
  DetailLayout,
  SidebarColumn,
  ContentColumn,
  RiskCard,
  RiskBar,
  RiskScore,
  RiskLabel,
  RevisionContentWrapper,
  RevisionErrorContainer,
} from "@/styles/solicitudes-credito.styles";
const SECTION_TABS: VerticalSidebarTabItem[] = [
  {
    value: "basic",
    label: "Información básica",
  },
  {
    value: "address",
    label: "Dirección",
  },
  {
    value: "family",
    label: "Familia",
  },
  {
    value: "employment",
    label: "Empleo",
  },
  {
    value: "references",
    label: "Referencias",
  },
  {
    value: "documentation",
    label: "Documentación",
  },
  {
    value: "credit-bureau",
    label: "Buró de crédito",
  },
  {
    value: "biometrics",
    label: "Biometricos",
  },
  {
    value: "purchase-intention",
    label: "Intención de compra",
  },
];
const RISK_LABELS: Record<string, string> = {
  low: "Riesgo bajo",
  medium: "Riesgo medio",
  high: "Riesgo alto",
};
export default function CreditApplicationReviewPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = router.query;
  const [activeSection, setActiveSection] =
    useState<CreditApplicationDetailSection>("basic");
  const [imageViewer, setImageViewer] = useState<{
    title: string;
    subtitle: string;
    url: string;
    backgroundColor?: string;
  } | null>(null);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [requestAdditionalInfoOpen, setRequestAdditionalInfoOpen] =
    useState(false);
  const [isConsultingBuro, setIsConsultingBuro] = useState(false);
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showError = useSnackbarStore((s) => s.showError);
  const idString = typeof id === "string" ? id : undefined;
  const numericId = idString !== undefined ? Number(idString) : NaN;
  const idIsValid = idString !== undefined && Number.isFinite(numericId);
  const detailQuery = useQuery({
    queryKey: ["credit-application", "review", idString],
    queryFn: () => getCreditApplicationById(idString!),
    enabled: router.isReady && idIsValid,
  });
  const detail = useMemo(
    () =>
      idIsValid && detailQuery.data
        ? mapCreditApplicationDetailResponseToReviewDetail(
            numericId,
            detailQuery.data,
          )
        : null,
    [detailQuery.data, idIsValid, numericId],
  );
  const handleConsultBuro = useCallback(async () => {
    if (!idString) return;
    setIsConsultingBuro(true);
    try {
      const result = await consultCreditBureau(idString);
      await detailQuery.refetch();
      if (!result) {
        showError("No se pudo consultar Buró de Crédito.");
        return;
      }
      if (result.success || result.consultStatus === "SUCCESS") {
        showSuccess(result.message || "Consulta a Buró realizada correctamente.");
        return;
      }
      showError(result.message || "La consulta a Buró falló.");
    } catch {
      showError("No se pudo consultar Buró de Crédito.");
    } finally {
      setIsConsultingBuro(false);
    }
  }, [detailQuery, idString, showError, showSuccess]);
  const breadcrumbs: BreadcrumbItem[] = [
    {
      label: "Solicitudes de crédito",
      href: "/solicitudes-credito",
    },
    {
      label: "Revisión de solicitud",
      href: undefined,
    },
  ];
  const handleBack = () => {
    void router.push("/solicitudes-credito");
  };
  const handleOpenImageViewer = useCallback(
    (
      title: string,
      subtitle: string,
      url: string,
      backgroundColor?: string,
    ) => {
      setImageViewer({
        title,
        subtitle,
        url,
        backgroundColor,
      });
    },
    [],
  );
  const handleGoToClientProfile = () => {
    if (!detail?.approvedClientId) {
      return;
    }
    void router.push(`/clientes/${detail.approvedClientId}`);
  };
  if (!router.isReady) {
    return null;
  }
  if (!idString || !idIsValid) {
    return (
      <Stack spacing={3}>
        <Breadcrumbs items={breadcrumbs} showBackButton onBack={handleBack} />
        <RevisionErrorContainer>
          <Typography>Identificador de solicitud no válido</Typography>
          <Button
            variant="outlined"
            onClick={handleBack}
            sx={{
              mt: 2,
            }}
          >
            Volver al listado
          </Button>
        </RevisionErrorContainer>
      </Stack>
    );
  }
  if (detailQuery.isPending) {
    return (
      <Stack spacing={3}>
        <Breadcrumbs items={breadcrumbs} showBackButton onBack={handleBack} />
        <DetailLayout>
          <SidebarColumn>
            <Skeleton
              variant="rectangular"
              height={72}
              sx={{
                borderRadius: 1,
              }}
            />
            <Skeleton
              variant="rectangular"
              height={320}
              sx={{
                borderRadius: 1,
              }}
            />
          </SidebarColumn>
          <ContentColumn>
            <Skeleton
              variant="rectangular"
              height={400}
              sx={{
                borderRadius: 1,
              }}
            />
          </ContentColumn>
        </DetailLayout>
      </Stack>
    );
  }
  if (detailQuery.isError || !detail) {
    return (
      <Stack spacing={3}>
        <Breadcrumbs items={breadcrumbs} showBackButton onBack={handleBack} />
        <RevisionErrorContainer>
          <Typography>
            No se pudo cargar la solicitud, intenta nuevamente.
          </Typography>
          <Button
            variant="outlined"
            onClick={() => void detailQuery.refetch()}
            sx={{
              mt: 2,
              mr: 1,
            }}
          >
            Reintentar
          </Button>
          <Button
            variant="outlined"
            onClick={handleBack}
            sx={{
              mt: 2,
            }}
          >
            Volver al listado
          </Button>
        </RevisionErrorContainer>
      </Stack>
    );
  }
  // FOLY-287: Buró blocks approval only when the API says it is required.
  const buroRequired = detail.creditBureau.requiredForApproval !== false;
  const canApproveByBuro =
    !buroRequired || detail.creditBureau.queryStatus === "SUCCESS";
  const buroApproveBlockReason = !buroRequired
    ? ""
    : detail.creditBureau.queryStatus === "FAILED"
      ? "La consulta a Buró falló; reintenta antes de aprobar."
      : detail.creditBureau.queryStatus === "NOT_QUERIED"
        ? "Consulta Buró de Crédito pendiente."
        : "";
  const canApproveByFaceMatch = detail.faceMatch.status === "SUCCESS";
  const faceMatchApproveBlockReason =
    detail.faceMatch.status === "FAILED"
      ? "Identidad no verificada: el rostro capturado no coincide con la identificación."
      : detail.faceMatch.status === "NOT_VERIFIED"
        ? "Falta la verificación biométrica facial exitosa."
        : "";
  const approveDisabledByStatus =
    detail.status === "DRAFT" || detail.status === "CANCELLED";
  const approveButtonDisabled =
    approveDisabledByStatus || !canApproveByBuro || !canApproveByFaceMatch;
  const approveTooltipTitle =
    !approveDisabledByStatus
      ? faceMatchApproveBlockReason || buroApproveBlockReason
      : "";
  return (
    <>
      <Stack spacing={3}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={2}
        >
          <Breadcrumbs items={breadcrumbs} showBackButton onBack={handleBack} />
          {detail.status === "APPROVED" ? (
            <CreditApplicationStatusCard
              variant="approved"
              approvedBaseCreditLineAmount={detail.approvedBaseCreditLineAmount}
              onGoToProfile={handleGoToClientProfile}
              disableGoToProfile={!detail.approvedClientId}
            />
          ) : detail.status === "REJECTED" ? (
            <CreditApplicationStatusCard
              variant="rejected"
              rejectionReason={detail.rejectionReason}
            />
          ) : (
            <Grid container spacing={1} flexWrap="wrap">
              <Grid
                size={{
                  xs: 6,
                  md: "auto",
                }}
              >
                <Button
                  fullWidth
                  variant="option"
                  color="inherit"
                  style={{
                    textOverflow: "ellipsis",
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                  }}
                  onClick={() => setRequestAdditionalInfoOpen(true)}
                  disabled={detail.status === "CANCELLED"}
                >
                  Solicitar inf. adicional
                </Button>
              </Grid>
              <Grid
                size={{
                  xs: 6,
                  md: "auto",
                }}
              >
                <Button
                  fullWidth
                  variant="option"
                  color="error"
                  onClick={() => setRejectModalOpen(true)}
                  disabled={detail.status === "CANCELLED"}
                >
                  Rechazar solicitud
                </Button>
              </Grid>
              <Grid
                size={{
                  xs: 6,
                  md: "auto",
                }}
              >
                <Tooltip title={approveTooltipTitle}>
                  <Box
                    component="span"
                    sx={{ display: "inline-flex", width: "100%" }}>
                    <Button
                      fullWidth
                      variant="contained"
                      onClick={() => setApproveModalOpen(true)}
                      disabled={approveButtonDisabled}>
                      Aprobar solicitud
                    </Button>
                  </Box>
                </Tooltip>
              </Grid>
            </Grid>
          )}
        </Stack>

        <DetailLayout>
          <SidebarColumn>
            <RiskCard>
              <RiskBar />
              <RiskScore>{detail.riskScore}</RiskScore>
              <RiskLabel>
                {RISK_LABELS[detail.riskLevel] ?? detail.riskLevel}
              </RiskLabel>
            </RiskCard>
            <VerticalSidebarTabs
              tabs={SECTION_TABS}
              value={activeSection}
              onChange={(v) =>
                setActiveSection(v as CreditApplicationDetailSection)
              }
              dividerBeforeValue="purchase-intention"
            />
          </SidebarColumn>
          <ContentColumn>
            <RevisionContentWrapper>
              <SectionContent
                detail={detail}
                activeSection={activeSection}
                onOpenImageViewer={handleOpenImageViewer}
                onConsultBuro={handleConsultBuro}
                isConsultingBuro={isConsultingBuro}
              />
            </RevisionContentWrapper>
          </ContentColumn>
        </DetailLayout>
      </Stack>

      {imageViewer && (
        <ImageViewerModal
          open={!!imageViewer}
          onClose={() => setImageViewer(null)}
          title={imageViewer.title}
          subtitle={imageViewer.subtitle}
          imageUrl={imageViewer.url}
          previewBackgroundColor={imageViewer.backgroundColor}
        />
      )}

      <ApproveCreditModal
        open={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        applicationId={idString}
        onApproveSuccess={() => {
          void queryClient.invalidateQueries({
            queryKey: ["credit-application", "review", idString],
          });
          void detailQuery.refetch();
        }}
      />

      <RejectCreditModal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        applicationId={idString}
        cooldownMonths={6}
        onRejectSuccess={() => {
          void queryClient.invalidateQueries({
            queryKey: ["credit-application", "review", idString],
          });
          void detailQuery.refetch();
        }}
      />

      <RequestAdditionalInfoModal
        applicationId={idString}
        requestedItems={detailQuery.data?.additionalInformationRequested ?? []}
        open={requestAdditionalInfoOpen}
        onClose={() => setRequestAdditionalInfoOpen(false)}
      />
    </>
  );
}
