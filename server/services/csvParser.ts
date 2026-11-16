import type {
  ReconciliationItem,
  Transaction,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from '../../src/types/finance.ts';

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeType(raw: string): TransactionType {
  const lower = raw.trim().toLowerCase();
  if (lower === 'debit' || lower === 'dr' || lower === 'out' || lower === 'expense') {
    return 'Debit';
  }
  return 'Credit';
}

function normalizeStatus(raw: string): TransactionStatus {
  const lower = raw.trim().toLowerCase();
  if (lower === 'pending' || lower === 'processing') return 'Pending';
  if (lower === 'failed' || lower === 'declined' || lower === 'error') return 'Failed';
  if (lower === 'unmatched') return 'Unmatched';
  if (lower === 'suspicious' || lower === 'flagged') return 'Suspicious';
  return 'Success';
}

function normalizeSource(raw: string | undefined): TransactionSource {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower === 'simulated_bank') return 'simulated_bank';
  if (lower === 'merchant_pos') return 'merchant_pos';
  return 'uploaded_statement';
}

function normalizeDate(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // Support DD/MM/YYYY or DD-MM-YYYY
  const dmy = trimmed.match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export interface ParsedCsvResult {
  transactions: Transaction[];
  errors: string[];
}

export function parseBankStatementCsv(csvContent: string): ParsedCsvResult {
  const cleanContent = csvContent.replace(/^\uFEFF/, '').trim();
  if (!cleanContent) {
    return { transactions: [], errors: ['The uploaded CSV file is empty.'] };
  }

  const lines = cleanContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      transactions: [],
      errors: ['CSV must include a header row and at least one transaction row.'],
    };
  }

  const rawHeaders = splitCsvLine(lines[0]);
  const headerMap = new Map<string, number>();
  rawHeaders.forEach((h, idx) => {
    headerMap.set(normalizeHeader(h), idx);
  });

  const findCol = (candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headerMap.get(c);
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const colTxnId = findCol(['transactionid', 'txnid', 'id', 'reference']);
  const colDate = findCol(['date', 'transactiondate', 'txndate', 'valuedate']);
  const colDesc = findCol(['description', 'narration', 'particulars', 'remarks', 'memo']);
  const colAmount = findCol(['amount', 'amt', 'value', 'inr']);
  const colType = findCol(['transactiontype', 'type', 'drcr', 'creditdebit']);
  const colUpiRef = findCol(['upireferenceid', 'upirefid', 'upiref', 'rrn', 'utr']);
  const colStatus = findCol(['status', 'state']);
  const colSource = findCol(['source', 'origin']);
  const colTime = findCol(['timestamp', 'time']);

  const missingCols: string[] = [];
  if (colDate === -1) missingCols.push('Date');
  if (colDesc === -1) missingCols.push('Description');
  if (colAmount === -1) missingCols.push('Amount');

  if (missingCols.length > 0) {
    return {
      transactions: [],
      errors: [
        `Missing required CSV column(s): ${missingCols.join(', ')}. Expected headers like Transaction ID, Date, Description, Amount, Transaction Type, UPI Reference ID, Status.`,
      ],
    };
  }

  const transactions: Transaction[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    if (cells.length === 1 && cells[0] === '') continue;

    const rawAmount = (cells[colAmount] ?? '').replace(/[₹,\s]/g, '');
    const amount = Number.parseFloat(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.push(`Row ${i + 1}: Invalid amount "${cells[colAmount] ?? ''}"`);
      continue;
    }

    const txnId =
      colTxnId !== -1 && cells[colTxnId]
        ? cells[colTxnId]
        : `UPL${Date.now().toString().slice(-6)}${String(i).padStart(3, '0')}`;

    const upiRefId =
      colUpiRef !== -1 && cells[colUpiRef]
        ? cells[colUpiRef]
        : `UPI${Math.floor(432000000000 + i * 137)}`;

    transactions.push({
      id: `upl-${i}-${txnId}`,
      transactionId: txnId,
      date: normalizeDate(cells[colDate] ?? ''),
      timestamp:
        colTime !== -1 && /^\d{2}:\d{2}/.test(cells[colTime] ?? '')
          ? (cells[colTime] ?? '').slice(0, 5)
          : `${String(9 + (i % 11)).padStart(2, '0')}:${String((i * 13) % 60).padStart(2, '0')}`,
      description: cells[colDesc] || 'Uploaded UPI Statement Entry',
      amount: Number(amount.toFixed(2)),
      type: colType !== -1 ? normalizeType(cells[colType] ?? '') : 'Credit',
      upiRefId,
      status: colStatus !== -1 ? normalizeStatus(cells[colStatus] ?? '') : 'Success',
      source: colSource !== -1 ? normalizeSource(cells[colSource]) : 'uploaded_statement',
    });
  }

  if (transactions.length === 0 && errors.length === 0) {
    errors.push('No valid transaction rows could be parsed from the CSV file.');
  }

  return { transactions, errors };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeTransactionsCsv(rows: Transaction[]): string {
  const headers = [
    'Transaction ID',
    'Date',
    'Time',
    'Description',
    'Amount (INR)',
    'Transaction Type',
    'UPI Reference ID',
    'Status',
    'Source',
  ];
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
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
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function serializeReconciliationCsv(rows: ReconciliationItem[]): string {
  const headers = [
    'Transaction ID',
    'UPI Reference ID',
    'Description',
    'Type',
    'Merchant Date',
    'Bank Date',
    'Merchant Amount (INR)',
    'Bank Amount (INR)',
    'Reconciliation Status',
    'Notes',
    'Source',
  ];
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.transactionId,
        r.upiRefId,
        r.description,
        r.type,
        r.merchantDate ?? '-',
        r.bankDate ?? '-',
        r.merchantAmount ?? '-',
        r.bankAmount ?? '-',
        r.reconciliationStatus,
        r.discrepancyReason,
        r.source,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export const SAMPLE_BANK_STATEMENT_CSV = `Transaction ID,Date,Time,Description,Amount,Transaction Type,UPI Reference ID,Status,Source
TXN20261116101,2026-11-16,09:15,UPI QR - Fresh Milk & Groceries (Rekha S),480,Credit,UPI432190001001,Success,uploaded_statement
TXN20261116102,2026-11-16,10:30,GPay QR - Rice 10kg & Dal (Vikas Kumar),1350,Credit,UPI432190001002,Success,uploaded_statement
TXN20261116103,2026-11-16,12:10,Wholesale Cold Drink Stock (Metro Distributors),5600,Debit,UPI432190001003,Success,uploaded_statement
TXN20261116104,2026-11-16,14:45,PhonePe QR - Bakery & Biscuits (Anita Roy),325,Credit,UPI432190001004,Pending,uploaded_statement
TXN20261116105,2026-11-16,16:20,UPI QR - Festival Gift Hamper (Deepak M),2900,Credit,UPI432190001005,Success,uploaded_statement
TXN20261116106,2026-11-16,23:52,Unrecognized Late-Night Payout (VPA test99@okicici),42000,Debit,UPI432190001006,Suspicious,uploaded_statement
TXN20261104005,2026-11-04,12:05,UPI/CR/430911209005/MEENA KUMARI (Corrected),2450,Credit,UPI430911209005,Success,uploaded_statement
TXN20261110018,2026-11-10,16:50,UPI/CR/431511209018/SAGAR EVENTS,4200,Credit,UPI431511209018,Success,uploaded_statement
`;
