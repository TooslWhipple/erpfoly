import { Sparkles } from "lucide-react";
import { CreditLimitBar } from "@/components/CreditLimitBar";
import { formatMxn, formatPoints } from "@/utils/number";
import {
  BalanceItem,
  BalanceLabel,
  BalanceList,
  BalanceValue,
  CreditLimitSlot,
  FinancialSummaryRoot,
} from "./styles";

export interface ClientFinancialSummaryProps {
  /** Omit for cash clients. */
  credit?: {
    authorized: number;
    used: number;
    available: number;
  };
  /** Only shown when positive. */
  creditBalance: number;
  /** Always shown, also at 0, so the seller can answer the client. */
  loyaltyPoints: number;
}

export function ClientFinancialSummary({
  credit,
  creditBalance,
  loyaltyPoints,
}: ClientFinancialSummaryProps) {
  return (
    <FinancialSummaryRoot>
      <BalanceList>
        {creditBalance > 0 ? (
          <BalanceItem>
            <BalanceLabel>Saldo a favor</BalanceLabel>
            <BalanceValue>{formatMxn(creditBalance)}</BalanceValue>
          </BalanceItem>
        ) : null}
        <BalanceItem>
          <BalanceLabel>
            <Sparkles size={14} aria-hidden />
            Folypuntos
          </BalanceLabel>
          <BalanceValue>{formatPoints(loyaltyPoints)}</BalanceValue>
        </BalanceItem>
      </BalanceList>
      {credit ? (
        <CreditLimitSlot>
          <CreditLimitBar
            creditLimit={credit.authorized}
            creditUsed={credit.used}
            creditAvailable={credit.available}
          />
        </CreditLimitSlot>
      ) : null}
    </FinancialSummaryRoot>
  );
}
