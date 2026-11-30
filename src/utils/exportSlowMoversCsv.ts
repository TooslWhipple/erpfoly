import { downloadBlob } from "@/lib/printing/print-pdf";
import type { SlowMoverItem } from "@/types/executive-dashboard.types";

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSlowMoversCsv(
  items: SlowMoverItem[],
  filename = "reporte-liquidacion-productos-lentos.csv",
): void {
  const headers = [
    "SKU",
    "Producto",
    "Departamento",
    "Sucursal",
    "Stock",
    "Días en inventario",
  ];

  const rows = items.map((item) => [
    escapeCsvCell(item.sku),
    escapeCsvCell(item.name),
    escapeCsvCell(item.department),
    escapeCsvCell(item.branchName),
    escapeCsvCell(item.stock),
    escapeCsvCell(item.daysInInventory),
  ]);

  const csvContent =
    "\uFEFF" +
    [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join(
      "\r\n",
    );

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  downloadBlob(blob, filename);
}
