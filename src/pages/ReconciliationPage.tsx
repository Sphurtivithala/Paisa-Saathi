import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import { StatusIndicator } from '../components/StatusIndicator';
import { financeApi } from '../services/api';
import type { ReconciliationStatus, ReconciliationSummary } from '../types/finance';
import { formatDateShort, formatINR, formatTimestampLabel } from '../utils/formatters';

interface ReconciliationPageProps {
  refreshTrigger: number;
  onDataUpdated: () => Promise<void>;
}

export function ReconciliationPage({
  refreshTrigger,
  onDataUpdated,
}: ReconciliationPageProps) {
  const [summary, setSummary] = useState<ReconciliationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [statusTab, setStatusTab] = useState<'All' | ReconciliationStatus>('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const data = await financeApi.getReconciliation();
        if (active) setSummary(data);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [refreshTrigger]);

  const handleRunReconciliation = async () => {
    try {
      setRunning(true);
      const data = await financeApi.runReconciliation();
      setSummary(data);
      await onDataUpdated();
    } finally {
      setRunning(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (!summary) return [];
    const q = search.trim().toLowerCase();
    return summary.items.filter((item) => {
      if (statusTab !== 'All' && item.reconciliationStatus !== statusTab) {
        return false;
      }
      if (q) {
        return (
          item.transactionId.toLowerCase().includes(q) ||
          item.upiRefId.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.discrepancyReason.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [summary, statusTab, search]);

  if (loading || !summary) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Matched Transactions</p>
          <p className="mt-2 text-2xl font-display font-bold text-emerald-700 tabular-nums">
            {summary.matchedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Exact match in merchant & bank records
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Unmatched Transactions</p>
          <p className="mt-2 text-2xl font-display font-bold text-orange-700 tabular-nums">
            {summary.unmatchedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Present in only one statement
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Mismatched Transactions</p>
          <p className="mt-2 text-2xl font-display font-bold text-amber-700 tabular-nums">
            {summary.mismatchedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Amount, date, or reference differs
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Reconciliation Rate
          </p>
          <p className="mt-2 text-2xl font-display font-bold text-blue-900 tabular-nums">
            {summary.reconciliationPercentage}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.matchedCount} of {summary.totalRecords} total entries
          </p>
        </div>
      </section>

      {/* Controls Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            {(['All', 'Matched', 'Unmatched', 'Mismatched'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  statusTab === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px]">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter reconciliation records..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs text-slate-500 hidden sm:inline">
            Last run: {formatTimestampLabel(summary.lastRunAt)}
          </span>

          <a
            href={financeApi.getExportReconciliationUrl()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
            <span>Download Reconciliation Report</span>
          </a>

          <button
            type="button"
            onClick={handleRunReconciliation}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{running ? 'Reconciling...' : 'Run Reconciliation'}</span>
          </button>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No reconciliation entries match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Transaction ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">UPI Reference</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    Merchant Amount
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    Bank Amount
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Dates (Merch / Bank)</th>
                  <th className="py-3 px-4 whitespace-nowrap">Result</th>
                  <th className="py-3 px-4">Comparison Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {item.transactionId}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {item.upiRefId}
                    </td>
                    <td className="py-3 px-4 text-slate-800 max-w-xs truncate">
                      {item.description}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {item.merchantAmount !== null
                        ? formatINR(item.merchantAmount)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {item.bankAmount !== null ? formatINR(item.bankAmount) : '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {item.merchantDate ? formatDateShort(item.merchantDate) : '—'}
                      {' / '}
                      {item.bankDate ? formatDateShort(item.bankDate) : '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusIndicator status={item.reconciliationStatus} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 min-w-[240px]">
                      {item.discrepancyReason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
