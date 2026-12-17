import type { ManualLateFeeLine } from "@/types/clientes.types";
import { roundToCents } from "./number";

export interface ManualLateFeeCreditGroup {
  creditId: number;
  saleFolio: string;
  lines: ManualLateFeeLine[];
  subtotal: number;
}

/**
 * Up to this many installments the preview opens every credit; beyond it the
 * credits start closed so the per-credit subtotals fit on one screen.
 */
export const MANUAL_LATE_FEE_EXPANDED_MAX_LINES = 6;

/** Groups the preview by credit, keeping the API order (oldest due date first). */
export function groupManualLateFeeByCredit(
  lines: ManualLateFeeLine[],
): ManualLateFeeCreditGroup[] {
  const groups = new Map<number, ManualLateFeeCreditGroup>();
  for (const line of lines) {
    let group = groups.get(line.creditId);
    if (!group) {
      group = {
        creditId: line.creditId,
        saleFolio: line.saleFolio,
        lines: [],
        subtotal: 0,
      };
      groups.set(line.creditId, group);
    }
    group.lines.push(line);
    group.subtotal = roundToCents(group.subtotal + line.amount);
  }
  return Array.from(groups.values());
}

export function shouldExpandManualLateFeeGroups(
  groups: ManualLateFeeCreditGroup[],
): boolean {
  const lineCount = groups.reduce((sum, group) => sum + group.lines.length, 0);
  return groups.length <= 1 || lineCount <= MANUAL_LATE_FEE_EXPANDED_MAX_LINES;
}

export function pluralize(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
