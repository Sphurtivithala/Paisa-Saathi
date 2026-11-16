import type {
  BankSettlementRecord,
  ReconciliationItem,
  ReconciliationSummary,
  Transaction,
} from '../../src/types/finance.ts';

export function runReconciliationEngine(
  merchantTransactions: Transaction[],
  bankRecords: BankSettlementRecord[]
): ReconciliationSummary {
  const bankByTxnId = new Map<string, BankSettlementRecord>();
  const bankByUpiRef = new Map<string, BankSettlementRecord>();

  for (const bank of bankRecords) {
    bankByTxnId.set(bank.transactionId.trim().toUpperCase(), bank);
    if (bank.upiRefId) {
      bankByUpiRef.set(bank.upiRefId.trim().toUpperCase(), bank);
    }
  }

  const matchedBankIds = new Set<string>();
  const items: ReconciliationItem[] = [];

  for (const m of merchantTransactions) {
    const txnKey = m.transactionId.trim().toUpperCase();
    const refKey = m.upiRefId.trim().toUpperCase();

    const bankMatch = bankByTxnId.get(txnKey) ?? bankByUpiRef.get(refKey);

    if (!bankMatch) {
      items.push({
        id: `rec-m-${m.transactionId}`,
        transactionId: m.transactionId,
        upiRefId: m.upiRefId,
        description: m.description,
        merchantDate: m.date,
        bankDate: null,
        merchantAmount: m.amount,
        bankAmount: null,
        type: m.type,
        reconciliationStatus: 'Unmatched',
        discrepancyReason: 'Recorded in merchant ledger, missing in bank settlement statement.',
        source: m.source,
      });
      continue;
    }

    matchedBankIds.add(bankMatch.transactionId.trim().toUpperCase());

    const reasons: string[] = [];
    if (Math.abs(m.amount - bankMatch.amount) > 0.01) {
      reasons.push(
        `Amount mismatch: Merchant ₹${m.amount.toLocaleString('en-IN')} vs Bank ₹${bankMatch.amount.toLocaleString('en-IN')}`
      );
    }
    if (m.date !== bankMatch.date) {
      reasons.push(`Date mismatch: Merchant ${m.date} vs Bank ${bankMatch.date}`);
    }
    if (
      m.upiRefId.trim().toUpperCase() !== bankMatch.upiRefId.trim().toUpperCase()
    ) {
      reasons.push(
        `UPI Ref mismatch: ${m.upiRefId} vs ${bankMatch.upiRefId}`
      );
    }

    if (reasons.length > 0) {
      items.push({
        id: `rec-mm-${m.transactionId}`,
        transactionId: m.transactionId,
        upiRefId: m.upiRefId,
        description: m.description,
        merchantDate: m.date,
        bankDate: bankMatch.date,
        merchantAmount: m.amount,
        bankAmount: bankMatch.amount,
        type: m.type,
        reconciliationStatus: 'Mismatched',
        discrepancyReason: reasons.join(' · '),
        source: bankMatch.source,
      });
    } else {
      items.push({
        id: `rec-ok-${m.transactionId}`,
        transactionId: m.transactionId,
        upiRefId: m.upiRefId,
        description: m.description,
        merchantDate: m.date,
        bankDate: bankMatch.date,
        merchantAmount: m.amount,
        bankAmount: bankMatch.amount,
        type: m.type,
        reconciliationStatus: 'Matched',
        discrepancyReason: 'Exact match on Transaction ID, UPI Reference, Amount, and Date.',
        source: bankMatch.source,
      });
    }
  }

  // Remaining bank entries that had no merchant counterpart
  for (const bank of bankRecords) {
    const key = bank.transactionId.trim().toUpperCase();
    if (!matchedBankIds.has(key)) {
      items.push({
        id: `rec-b-${bank.transactionId}`,
        transactionId: bank.transactionId,
        upiRefId: bank.upiRefId,
        description: bank.description,
        merchantDate: null,
        bankDate: bank.date,
        merchantAmount: null,
        bankAmount: bank.amount,
        type: bank.type,
        reconciliationStatus: 'Unmatched',
        discrepancyReason: 'Present in bank settlement statement, missing from merchant records.',
        source: bank.source,
      });
    }
  }

  // Order mismatches and unmatched first for quick triage
  const priority: Record<ReconciliationItem['reconciliationStatus'], number> = {
    Mismatched: 0,
    Unmatched: 1,
    Matched: 2,
  };
  items.sort((a, b) => priority[a.reconciliationStatus] - priority[b.reconciliationStatus]);

  const totalRecords = items.length;
  const matchedCount = items.filter((i) => i.reconciliationStatus === 'Matched').length;
  const unmatchedCount = items.filter((i) => i.reconciliationStatus === 'Unmatched').length;
  const mismatchedCount = items.filter((i) => i.reconciliationStatus === 'Mismatched').length;
  const reconciliationPercentage =
    totalRecords > 0 ? Number(((matchedCount / totalRecords) * 100).toFixed(1)) : 0;

  return {
    totalRecords,
    matchedCount,
    unmatchedCount,
    mismatchedCount,
    reconciliationPercentage,
    lastRunAt: new Date().toISOString(),
    items,
  };
}
