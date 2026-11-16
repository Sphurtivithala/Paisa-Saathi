import type { Transaction } from '../types/finance';

export function formatINR(amount: number, showDecimals = false): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestampLabel(isoStr: string): string {
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatSourceLabel(source: string): string {
  switch (source) {
    case 'uploaded_statement':
      return 'Uploaded Statement';
    case 'simulated_bank':
      return 'Simulated Bank';
    case 'merchant_pos':
      return 'Merchant Ledger';
    default:
      return source;
  }
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildTransactionsCsv(rows: Transaction[]): string {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    return s.includes(',') || s.includes('"')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const header = [
    'Transaction ID',
    'Date',
    'Time',
    'Description',
    'Amount (INR)',
    'Transaction Type',
    'UPI Reference ID',
    'Status',
    'Source',
  ].join(',');

  const lines = rows.map((r) =>
    [
      r.transactionId,
      r.date,
      r.timestamp,
      r.description,
      r.amount,
      r.type,
      r.upiRefId,
      r.status,
      r.source,
    ]
      .map(escape)
      .join(',')
  );

  return [header, ...lines].join('\n');
}
