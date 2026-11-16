import axios from 'axios';
import type {
  AnomalySummary,
  DashboardSummary,
  ReconciliationSummary,
  Transaction,
  UploadResponse,
} from '../types/finance';

// Configured for Express /api in preview; override with VITE_API_BASE_URL for standalone FastAPI
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface TransactionQueryParams {
  search?: string;
  type?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'date' | 'amount' | 'status' | 'type';
  sortDir?: 'asc' | 'desc';
}

export const financeApi = {
  async getDashboard(): Promise<DashboardSummary> {
    const { data } = await apiClient.get<DashboardSummary>('/dashboard');
    return data;
  },

  async getTransactions(
    params: TransactionQueryParams = {}
  ): Promise<{ total: number; items: Transaction[] }> {
    const { data } = await apiClient.get<{ total: number; items: Transaction[] }>(
      '/transactions',
      { params }
    );
    return data;
  },

  async uploadStatement(payload: {
    fileName: string;
    csvContent: string;
    mode: 'bank_statement' | 'merchant_ledger';
    previewOnly?: boolean;
  }): Promise<UploadResponse> {
    const { data } = await apiClient.post<UploadResponse>('/upload', payload);
    return data;
  },

  async getReconciliation(): Promise<ReconciliationSummary> {
    const { data } = await apiClient.get<ReconciliationSummary>('/reconciliation');
    return data;
  },

  async runReconciliation(): Promise<ReconciliationSummary> {
    const { data } = await apiClient.post<ReconciliationSummary>(
      '/reconciliation/run'
    );
    return data;
  },

  async getAnomalies(): Promise<AnomalySummary> {
    const { data } = await apiClient.get<AnomalySummary>('/anomalies');
    return data;
  },

  async runAnomalyDetection(): Promise<AnomalySummary> {
    const { data } = await apiClient.post<AnomalySummary>('/anomalies/run');
    return data;
  },

  async resetDemoData(): Promise<void> {
    await apiClient.post('/demo/reset');
  },

  getSampleCsvUrl(): string {
    return `${apiClient.defaults.baseURL}/sample-csv`;
  },

  getExportTransactionsUrl(): string {
    return `${apiClient.defaults.baseURL}/export/transactions`;
  },

  getExportReconciliationUrl(): string {
    return `${apiClient.defaults.baseURL}/export/reconciliation`;
  },
};
