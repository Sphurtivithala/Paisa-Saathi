import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  UploadCloud,
} from 'lucide-react';
import { StatusIndicator } from '../components/StatusIndicator';
import { financeApi } from '../services/api';
import type { Transaction, UploadResponse } from '../types/finance';
import { formatDateShort, formatINR, formatSourceLabel } from '../utils/formatters';

interface UploadStatementPageProps {
  onDataUpdated: () => Promise<void>;
}

export function UploadStatementPage({ onDataUpdated }: UploadStatementPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [rawCsv, setRawCsv] = useState<string>('');
  const [importMode, setImportMode] = useState<'bank_statement' | 'merchant_ledger'>(
    'bank_statement'
  );
  const [previewRows, setPreviewRows] = useState<Transaction[]>([]);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [imported, setImported] = useState(false);

  const validateAndPreviewFile = async (file: File) => {
    setStatusMessage(null);
    setImported(false);

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setSelectedFileName(file.name);
      setPreviewRows([]);
      setRawCsv('');
      setStatusMessage({
        type: 'error',
        text: 'Unsupported file format. Please select a valid .csv bank statement file.',
      });
      return;
    }

    try {
      setLoading(true);
      const text = await file.text();
      setSelectedFileName(file.name);
      setRawCsv(text);

      const response: UploadResponse = await financeApi.uploadStatement({
        fileName: file.name,
        csvContent: text,
        mode: importMode,
        previewOnly: true,
      });

      setPreviewRows(response.preview);
      setStatusMessage({
        type: 'success',
        text: `Validated ${response.rowsParsed} rows in "${file.name}". Review the preview below and click "Import into Paisa Saathi" to process.`,
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Unable to parse CSV file. Check column headers and try again.';
      setPreviewRows([]);
      setStatusMessage({ type: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void validateAndPreviewFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void validateAndPreviewFile(file);
    }
  };

  const handleConfirmImport = async () => {
    if (!selectedFileName || !rawCsv || previewRows.length === 0) return;

    try {
      setLoading(true);
      const response = await financeApi.uploadStatement({
        fileName: selectedFileName,
        csvContent: rawCsv,
        mode: importMode,
        previewOnly: false,
      });
      setImported(true);
      setStatusMessage({
        type: 'success',
        text: response.message,
      });
      await onDataUpdated();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Import failed. Please verify the CSV format.';
      setStatusMessage({ type: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Instructions & Sample CSV */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display font-semibold text-lg text-slate-900">
              Upload CSV Bank or UPI Statement
            </h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              Upload your bank or UPI merchant CSV export to preview entries, update
              reconciliation matching, and run Isolation Forest anomaly checks. No
              bank credentials, PINs, or OTPs are ever requested.
            </p>
          </div>

          <a
            href={financeApi.getSampleCsvUrl()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-blue-900" aria-hidden="true" />
            <span>Download Sample CSV</span>
          </a>
        </div>

        {/* Target Ledger Selector */}
        <div className="mt-5 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-700">
              Import Destination
            </p>
            <p className="text-xs text-slate-500">
              Choose whether this CSV represents a bank settlement statement or merchant POS log
            </p>
          </div>

          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setImportMode('bank_statement')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                importMode === 'bank_statement'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bank Settlement Statement
            </button>
            <button
              type="button"
              onClick={() => setImportMode('merchant_ledger')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                importMode === 'merchant_ledger'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Merchant POS Log
            </button>
          </div>
        </div>

        {/* Drag and Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`mt-5 border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
            dragging
              ? 'border-blue-800 bg-blue-50/60'
              : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Choose CSV file"
          />

          <div className="w-12 h-12 rounded-xl bg-blue-950/5 border border-blue-900/15 mx-auto flex items-center justify-center text-blue-900">
            <UploadCloud className="w-6 h-6" aria-hidden="true" />
          </div>

          <p className="mt-4 text-sm font-semibold text-slate-900">
            Drag and drop your CSV statement here
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supported columns: Transaction ID, Date, Description, Amount, Transaction
            Type, UPI Reference ID, Status, Source
          </p>

          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Browse CSV File'}
            </button>
          </div>

          {selectedFileName && (
            <div className="mt-4 inline-flex items-center gap-2 text-xs text-slate-700">
              <FileSpreadsheet className="w-4 h-4 text-purple-800" aria-hidden="true" />
              <span className="font-mono">{selectedFileName}</span>
              {previewRows.length > 0 && (
                <span>· {previewRows.length} rows parsed</span>
              )}
            </div>
          )}
        </div>

        {/* Status Message */}
        {statusMessage && (
          <div
            role="status"
            className={`mt-4 p-4 rounded-lg border flex items-start gap-3 text-sm ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" aria-hidden="true" />
            )}
            <div className="flex-1">{statusMessage.text}</div>
          </div>
        )}
      </section>

      {/* Preview Table */}
      {previewRows.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Statement Preview ({previewRows.length} transactions)
              </h3>
              <p className="text-xs text-slate-500">
                {imported
                  ? 'Imported into active ledger, reconciliation engine, and anomaly scanner'
                  : 'Preview only — click Import to commit these rows to the dashboard'}
              </p>
            </div>

            {!imported && (
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-purple-800 hover:bg-purple-900 text-white text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
              >
                {loading ? 'Importing...' : 'Import into Paisa Saathi'}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Transaction ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">UPI Ref ID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {previewRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {row.transactionId}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateShort(row.date)}
                    </td>
                    <td className="py-3 px-4 text-slate-800 max-w-xs truncate">
                      {row.description}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {row.type}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {formatINR(row.amount)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {row.upiRefId}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusIndicator status={row.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatSourceLabel(row.source)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
