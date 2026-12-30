import { useEffect } from "react";

import {
  Table,
  TableBody,
  TableRow,
  Checkbox,
  InputAdornment,
  Typography,
  Stack,
  TableContainer,
  CircularProgress,
  Box,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Search as SearchIcon } from "@mui/icons-material";
import { FormTextField } from "@/components";
import { StyledTablePagination } from "@/components/TableCrud/styles";
import { FormCard } from "@/styles/catalogos/productos.styles";
import {
  StyledTableHead,
  StyledTableCell,
  StyledTableRow,
  ArticleTableCell,
  StatusChip,
  SearchContainer,
} from "@/styles/catalogos/promociones.styles";
import type { PromotionProductSelectionState } from "@/types/promociones.types";
import { EMPTY_PRODUCT_SELECTION } from "@/types/promociones.types";
import type { ProductListItem } from "@/services/productos.service";
import { usePaginatedList, type UsePaginatedListOptions } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";

const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT_ROWS_PER_PAGE = 50;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];

export interface PromotionProductsTableLabels {
  allSelected: (total: number) => string;
  selectAllHint: string;
  noScope: string;
  empty: string;
}

interface PromotionProductsTableProps {
  selection: PromotionProductSelectionState;
  onSelectionChange: (selection: PromotionProductSelectionState) => void;
  queryKey: string[];
  queryFn: UsePaginatedListOptions<ProductListItem>["queryFn"];
  extraParams: Record<string, unknown>;
  hasScope: boolean;
  scopeLoading?: boolean;
  labels: PromotionProductsTableLabels;
}

function isProductSelected(
  selection: PromotionProductSelectionState,
  productId: number,
): boolean {
  if (selection.selectAll) {
    return !selection.excludedIds.includes(productId);
  }
  return selection.includedIds.includes(productId);
}

export function PromotionProductsTable({
  selection,
  onSelectionChange,
  queryKey,
  queryFn,
  extraParams,
  hasScope,
  scopeLoading = false,
  labels,
}: PromotionProductsTableProps) {
  const [searchInput, setSearchInput, debouncedSearch] = useDebouncedInput(
    "",
    SEARCH_DEBOUNCE_MS,
  );

  const {
    data: products,
    total: totalRows,
    scopeTotal,
    page,
    rowsPerPage,
    setPage,
    setRowsPerPage,
    setSearch,
    isLoading: productsLoading,
    isFetching: productsFetching,
  } = usePaginatedList({
    queryKey,
    queryFn,
    initialPage: 0,
    initialRowsPerPage: DEFAULT_ROWS_PER_PAGE,
    extraParams,
    enabled: hasScope,
  });

  useEffect(() => {
    setSearch(debouncedSearch);
  }, [debouncedSearch, setSearch]);

  useEffect(() => {
    setPage(0);
  }, [extraParams, setPage]);

  const handleProductToggle = (productId: number) => {
    if (selection.selectAll) {
      const excluded = new Set(selection.excludedIds);
      if (excluded.has(productId)) {
        excluded.delete(productId);
      } else {
        excluded.add(productId);
      }
      onSelectionChange({
        ...selection,
        excludedIds: [...excluded],
      });
      return;
    }

    const included = new Set(selection.includedIds);
    if (included.has(productId)) {
      included.delete(productId);
    } else {
      included.add(productId);
    }
    onSelectionChange({
      ...selection,
      includedIds: [...included],
    });
  };

  const handleSelectAllProducts = () => {
    const allSelected = selection.selectAll && selection.excludedIds.length === 0;
    onSelectionChange(
      allSelected
        ? EMPTY_PRODUCT_SELECTION
        : { selectAll: true, excludedIds: [], includedIds: [] },
    );
  };

  const isAllSelected =
    hasScope && selection.selectAll && selection.excludedIds.length === 0;
  const isIndeterminate =
    (selection.selectAll && selection.excludedIds.length > 0) ||
    (!selection.selectAll && selection.includedIds.length > 0);

  const chipStatus = (status: string): "Activo" | "Draft" =>
    status === "ACTIVE" ? "Activo" : "Draft";

  const showInitialLoading =
    (scopeLoading || productsLoading) && hasScope && products.length === 0;

  return (
    <FormCard>
      <Stack direction="row" justifyContent="space-between" width="100%" alignItems="center">
        <Stack spacing={0.25}>
          <Typography variant="subtitle1">Productos</Typography>
          {hasScope && (
            <Typography variant="caption" color="text.secondary">
              {isAllSelected
                ? labels.allSelected(scopeTotal)
                : labels.selectAllHint}
            </Typography>
          )}
        </Stack>
        <SearchContainer>
          <FormTextField
            placeholder="Buscar"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            sx={{ width: 300 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
        </SearchContainer>
      </Stack>

      {showInitialLoading ? (
        <Box sx={{ display: "flex", justifyContent: "center", pt: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <>
          <Box sx={{ position: "relative" }}>
            {productsFetching && products.length > 0 && (
              <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "center",
                  pt: 3,
                  bgcolor: (theme) => alpha(theme.palette.background.paper, 0.6),
                  zIndex: 1,
                }}
              >
                <CircularProgress size={28} />
              </Box>
            )}
          <TableContainer>
            <Table>
              <StyledTableHead>
                <TableRow>
                  <StyledTableCell padding="checkbox" width={48}>
                    <Checkbox
                      checked={isAllSelected}
                      indeterminate={!isAllSelected && isIndeterminate}
                      onChange={handleSelectAllProducts}
                      disabled={!hasScope}
                    />
                  </StyledTableCell>
                  <StyledTableCell>Código</StyledTableCell>
                  <StyledTableCell>Estatus</StyledTableCell>
                  <StyledTableCell>Nombre</StyledTableCell>
                  <StyledTableCell>Departamento</StyledTableCell>
                  <StyledTableCell>Línea</StyledTableCell>
                  <StyledTableCell>Proveedor</StyledTableCell>
                </TableRow>
              </StyledTableHead>
              <TableBody>
                {products.length === 0 ? (
                  <TableRow>
                    <ArticleTableCell
                      colSpan={7}
                      align="center"
                      sx={{ py: 4, color: "text.secondary" }}
                    >
                      {!hasScope
                        ? labels.noScope
                        : searchInput
                          ? "No se encontraron productos"
                          : labels.empty}
                    </ArticleTableCell>
                  </TableRow>
                ) : (
                  products.map((product) => {
                    const isSelected = isProductSelected(selection, product.id);
                    const statusChip = chipStatus(product.status);
                    return (
                      <StyledTableRow key={product.id}>
                        <ArticleTableCell padding="checkbox">
                          <Checkbox
                            checked={isSelected}
                            onChange={() => handleProductToggle(product.id)}
                          />
                        </ArticleTableCell>
                        <ArticleTableCell>{product.code}</ArticleTableCell>
                        <ArticleTableCell>
                          <StatusChip
                            label={statusChip}
                            status={statusChip}
                            size="small"
                          />
                        </ArticleTableCell>
                        <ArticleTableCell>{product.name}</ArticleTableCell>
                        <ArticleTableCell>{product.department}</ArticleTableCell>
                        <ArticleTableCell>{product.line}</ArticleTableCell>
                        <ArticleTableCell>{product.supplier ?? "—"}</ArticleTableCell>
                      </StyledTableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
          </Box>
          {hasScope && totalRows > 0 && (
            <StyledTablePagination
              slots={{ root: "div" }}
              rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
              count={totalRows}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              onRowsPerPageChange={(event) =>
                setRowsPerPage(Number.parseInt(event.target.value, 10))
              }
              labelRowsPerPage="Filas por página:"
              labelDisplayedRows={({ from, to, count }) =>
                `${from}-${to} de ${count !== -1 ? count : `más de ${to}`}`
              }
            />
          )}
        </>
      )}
    </FormCard>
  );
}
