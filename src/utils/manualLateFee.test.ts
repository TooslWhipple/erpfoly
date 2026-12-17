import assert from "node:assert/strict";
import test from "node:test";
import type { ManualLateFeeLine } from "@/types/clientes.types";
import {
  groupManualLateFeeByCredit,
  pluralize,
  shouldExpandManualLateFeeGroups,
} from "./manualLateFee";

const line = (
  creditId: number,
  installmentNumber: number,
  amount: number,
): ManualLateFeeLine => ({
  installmentId: creditId * 100 + installmentNumber,
  creditId,
  saleFolio: `V-${creditId}`,
  installmentNumber,
  dueDate: "2026-12-05T12:00:00.000Z",
  outstandingPrincipal: 1000,
  amount,
});

test("agrupa la mora manual por crédito con su subtotal en centavos", () => {
  const groups = groupManualLateFeeByCredit([
    line(1, 1, 0.1),
    line(2, 1, 4.58),
    line(1, 2, 0.2),
  ]);

  assert.deepEqual(
    groups.map((group) => ({
      creditId: group.creditId,
      saleFolio: group.saleFolio,
      installments: group.lines.map((item) => item.installmentNumber),
      subtotal: group.subtotal,
    })),
    [
      { creditId: 1, saleFolio: "V-1", installments: [1, 2], subtotal: 0.3 },
      { creditId: 2, saleFolio: "V-2", installments: [1], subtotal: 4.58 },
    ],
  );
});

test("abre los créditos solo cuando son pocas parcialidades", () => {
  const few = groupManualLateFeeByCredit([line(1, 1, 1), line(2, 1, 1)]);
  const many = groupManualLateFeeByCredit(
    Array.from({ length: 10 }, (_, index) => line((index % 3) + 1, index + 1, 1)),
  );
  const oneLongCredit = groupManualLateFeeByCredit(
    Array.from({ length: 10 }, (_, index) => line(1, index + 1, 1)),
  );

  assert.equal(shouldExpandManualLateFeeGroups(few), true);
  assert.equal(shouldExpandManualLateFeeGroups(many), false);
  assert.equal(shouldExpandManualLateFeeGroups(oneLongCredit), true);
});

test("pluraliza conteos en español", () => {
  assert.equal(pluralize(1, "parcialidad", "parcialidades"), "1 parcialidad");
  assert.equal(pluralize(7, "crédito", "créditos"), "7 créditos");
});
