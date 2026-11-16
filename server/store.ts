import type {
  AnomalySummary,
  BankSettlementRecord,
  DailyActivityPoint,
  DashboardSummary,
  ReconciliationSummary,
  StatusDistributionPoint,
  Transaction,
  TransactionStatus,
} from '../src/types/finance.ts';
import { SEED_BANK_RECORDS, SEED_MERCHANT_TRANSACTIONS } from './data/seedData.ts';
import { runIsolationForest } from './ml/isolationForest.ts';
import { runReconciliationEngine } from './services/reconciliation.ts';

class FinanceStore {
  private merchantTransactions: Transaction[] = [];
  private bankRecords: BankSettlementRecord[] = [];
  private reconciliation: ReconciliationSummary | null = null;
  private anomalies: AnomalySummary | null = null;
  private uploadedFileName: string | null = null;
  private lastUpdatedAt: string = new Date().toISOString();

  constructor() {
    this.resetToSeed();
  }

  resetToSeed(): void {
    this.merchantTransactions = structuredClone(SEED_MERCHANT_TRANSACTIONS);
    this.bankRecords = structuredClone(SEED_BANK_RECORDS);
    this.uploadedFileName = null;
    this.lastUpdatedAt = new Date().toISOString();
    this.reconciliation = runReconciliationEngine(
      this.merchantTransactions,
      this.bankRecords
    );
    this.anomalies = runIsolationForest(this.merchantTransactions);
  }

  getTransactions(): Transaction[] {
    return this.merchantTransactions;
  }

  getBankRecords(): BankSettlementRecord[] {
    return this.bankRecords;
  }

  getReconciliation(): ReconciliationSummary {
    if (!this.reconciliation) {
      this.reconciliation = runReconciliationEngine(
        this.merchantTransactions,
        this.bankRecords
      );
    }
    return this.reconciliation;
  }

  runReconciliation(): ReconciliationSummary {
    this.reconciliation = runReconciliationEngine(
      this.merchantTransactions,
      this.bankRecords
    );
    this.lastUpdatedAt = new Date().toISOString();
    return this.reconciliation;
  }

  getAnomalies(): AnomalySummary {
    if (!this.anomalies) {
      this.anomalies = runIsolationForest(this.merchantTransactions);
    }
    return this.anomalies;
  }

  runAnomalyDetection(): AnomalySummary {
    this.anomalies = runIsolationForest(this.merchantTransactions);
    this.lastUpdatedAt = new Date().toISOString();
    return this.anomalies;
  }

  importUploadedTransactions(
    rows: Transaction[],
    fileName: string,
    mode: 'bank_statement' | 'merchant_ledger' = 'bank_statement'
  ): void {
    this.uploadedFileName = fileName;
    this.lastUpdatedAt = new Date().toISOString();

    if (mode === 'bank_statement') {
      const bankMap = new Map<string, BankSettlementRecord>();
      for (const b of this.bankRecords) {
        bankMap.set(b.transactionId.toUpperCase(), b);
      }
      const merchantMap = new Map<string, Transaction>();
      for (const m of this.merchantTransactions) {
        merchantMap.set(m.transactionId.toUpperCase(), m);
      }

      for (const row of rows) {
        const key = row.transactionId.toUpperCase();
        const settledStatus =
          row.status === 'Pending'
            ? 'Pending'
            : row.status === 'Failed'
            ? 'Failed'
            : 'Settled';

        bankMap.set(key, {
          transactionId: row.transactionId,
          date: row.date,
          description: row.description,
          amount: row.amount,
          type: row.type,
          upiRefId: row.upiRefId,
          status: settledStatus,
          source: 'uploaded_statement',
        });

        // Also surface uploaded statement transactions in main transaction table if not already present
        if (!merchantMap.has(key)) {
          merchantMap.set(key, {
            ...row,
            source: 'uploaded_statement',
          });
        }
      }

      this.bankRecords = Array.from(bankMap.values());
      this.merchantTransactions = Array.from(merchantMap.values());
    } else {
      const merchantMap = new Map<string, Transaction>();
      for (const m of this.merchantTransactions) {
        merchantMap.set(m.transactionId.toUpperCase(), m);
      }
      for (const row of rows) {
        merchantMap.set(row.transactionId.toUpperCase(), {
          ...row,
          source: 'uploaded_statement',
        });
      }
      this.merchantTransactions = Array.from(merchantMap.values());
    }

    // Recompute reconciliation and anomaly detection automatically on new data
    this.reconciliation = runReconciliationEngine(
      this.merchantTransactions,
      this.bankRecords
    );
    this.anomalies = runIsolationForest(this.merchantTransactions);
  }

  getDashboardSummary(): DashboardSummary {
    const txns = this.merchantTransactions;
    const rec = this.getReconciliation();
    const anom = this.getAnomalies();

    let totalReceived = 0;
    let totalSent = 0;
    let successfulCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let unmatchedCount = 0;
    let suspiciousCount = 0;

    const statusBuckets = new Map<TransactionStatus, { count: number; amount: number }>([
      ['Success', { count: 0, amount: 0 }],
      ['Pending', { count: 0, amount: 0 }],
      ['Failed', { count: 0, amount: 0 }],
      ['Unmatched', { count: 0, amount: 0 }],
      ['Suspicious', { count: 0, amount: 0 }],
    ]);

    const dailyMap = new Map<
      string,
      { received: number; sent: number; count: number }
    >();

    for (const tx of txns) {
      if (tx.type === 'Credit' && tx.status !== 'Failed') {
        totalReceived += tx.amount;
      } else if (tx.type === 'Debit' && tx.status !== 'Failed') {
        totalSent += tx.amount;
      }

      if (tx.status === 'Success') successfulCount++;
      else if (tx.status === 'Pending') pendingCount++;
      else if (tx.status === 'Failed') failedCount++;
      else if (tx.status === 'Unmatched') unmatchedCount++;
      else if (tx.status === 'Suspicious') suspiciousCount++;

      const bucket = statusBuckets.get(tx.status) ?? { count: 0, amount: 0 };
      bucket.count += 1;
      bucket.amount += tx.amount;
      statusBuckets.set(tx.status, bucket);

      const day = dailyMap.get(tx.date) ?? { received: 0, sent: 0, count: 0 };
      if (tx.type === 'Credit') day.received += tx.amount;
      else day.sent += tx.amount;
      day.count += 1;
      dailyMap.set(tx.date, day);
    }

    const dailyActivity: DailyActivityPoint[] = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => {
        const dt = new Date(`${date}T00:00:00`);
        const label = dt.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        });
        return {
          date,
          label,
          received: Number(val.received.toFixed(2)),
          sent: Number(val.sent.toFixed(2)),
          count: val.count,
          net: Number((val.received - val.sent).toFixed(2)),
        };
      });

    const statusDistribution: StatusDistributionPoint[] = Array.from(
      statusBuckets.entries()
    ).map(([status, val]) => ({
      status,
      count: val.count,
      amount: Number(val.amount.toFixed(2)),
    }));

    const recentAttentionItems = txns
      .filter((t) => t.status !== 'Success')
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);

    return {
      totalTransactions: txns.length,
      totalReceived: Number(totalReceived.toFixed(2)),
      totalSent: Number(totalSent.toFixed(2)),
      netBalance: Number((totalReceived - totalSent).toFixed(2)),
      successfulCount,
      pendingCount,
      failedCount,
      unmatchedCount: rec.unmatchedCount,
      suspiciousCount: Math.max(suspiciousCount, anom.anomalyCount),
      reconciliationPercentage: rec.reconciliationPercentage,
      dailyActivity,
      statusDistribution,
      recentAttentionItems,
      uploadedFileName: this.uploadedFileName,
      lastUpdatedAt: this.lastUpdatedAt,
    };
  }
}

export const financeStore = new FinanceStore();
