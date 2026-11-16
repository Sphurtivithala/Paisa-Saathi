export type TransactionType = 'Credit' | 'Debit';

export type TransactionStatus =
  | 'Success'
  | 'Pending'
  | 'Failed'
  | 'Unmatched'
  | 'Suspicious';

export type TransactionSource =
  | 'uploaded_statement'
  | 'simulated_bank'
  | 'merchant_pos';

export interface Transaction {
  id: string;
  transactionId: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // HH:mm
  description: string;
  amount: number;
  type: TransactionType;
  upiRefId: string;
  status: TransactionStatus;
  source: TransactionSource;
  counterparty?: string;
  category?: string;
}

export interface BankSettlementRecord {
  transactionId: string;
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  upiRefId: string;
  status: 'Settled' | 'Pending' | 'Failed';
  source: TransactionSource;
}

export type ReconciliationStatus = 'Matched' | 'Unmatched' | 'Mismatched';

export interface ReconciliationItem {
  id: string;
  transactionId: string;
  upiRefId: string;
  description: string;
  merchantDate: string | null;
  bankDate: string | null;
  merchantAmount: number | null;
  bankAmount: number | null;
  type: TransactionType;
  reconciliationStatus: ReconciliationStatus;
  discrepancyReason: string;
  source: TransactionSource;
}

export interface ReconciliationSummary {
  totalRecords: number;
  matchedCount: number;
  unmatchedCount: number;
  mismatchedCount: number;
  reconciliationPercentage: number;
  lastRunAt: string;
  items: ReconciliationItem[];
}

export interface AnomalyItem {
  id: string;
  transactionId: string;
  date: string;
  timestamp: string;
  description: string;
  amount: number;
  type: TransactionType;
  upiRefId: string;
  anomalyScore: number; // 0 to 1, higher = more unusual
  isAnomaly: boolean;
  classification: 'Normal' | 'Potentially Unusual';
  reasons: string[];
  explanation: string;
  features: {
    amountRatioToMedian: number;
    dailyFrequency: number;
    hourOfDay: number;
    zScore: number;
  };
}

export interface AnomalySummary {
  totalAnalyzed: number;
  anomalyCount: number;
  normalCount: number;
  suspiciousCount: number;
  threshold: number;
  modelName: string;
  lastRunAt: string;
  items: AnomalyItem[];
}

export interface DailyActivityPoint {
  date: string;
  label: string;
  received: number;
  sent: number;
  count: number;
  net: number;
}

export interface StatusDistributionPoint {
  status: TransactionStatus;
  count: number;
  amount: number;
}

export interface DashboardSummary {
  totalTransactions: number;
  totalReceived: number;
  totalSent: number;
  netBalance: number;
  successfulCount: number;
  pendingCount: number;
  failedCount: number;
  unmatchedCount: number;
  suspiciousCount: number;
  reconciliationPercentage: number;
  dailyActivity: DailyActivityPoint[];
  statusDistribution: StatusDistributionPoint[];
  recentAttentionItems: Transaction[];
  uploadedFileName: string | null;
  lastUpdatedAt: string;
}

export interface UploadResponse {
  success: boolean;
  fileName: string;
  rowsParsed: number;
  importedAs: 'bank_statement' | 'merchant_ledger';
  preview: Transaction[];
  message: string;
}
