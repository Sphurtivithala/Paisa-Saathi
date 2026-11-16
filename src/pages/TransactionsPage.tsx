import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Download,
  Search,
  X,
} from 'lucide-react';
import { StatusIndicator } from '../components/StatusIndicator';
import { financeApi } from '../services/api';
import type { Transaction } from '../types/finance';
import {
  buildTransactionsCsv,
  downloadCsvFile,
  formatDateShort,
  formatINR,
  formatSourceLabel,
} from '../utils/formatters';

interface TransactionsPageProps {
  refreshTrigger: number;
}

type SortField = 'date' | 'amount' | 'type' | 'status';

export function TransactionsPage({ refreshTrigger }: TransactionsPageProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await financeApi.getTransactions();
        if (active) setTransactions(res.items);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [refreshTrigger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((t) => {
      if (q) {
        const hit =
          t.transactionId.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.upiRefId.toLowerCase().includes(q) ||
          (t.counterparty ?? '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (typeFilter !== 'All' && t.type !== typeFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (dateFrom && t.date < dateFrom) return false;
      if (dateTo && t.date > dateTo) return false;
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'amount') cmp = a.amount - b.amount;
      else if (sortBy === 'status') cmp = a.status.localeCompare(b.status);
      else if (sortBy === 'type') cmp = a.type.localeCompare(b.type);
      else cmp = `${a.date} ${a.timestamp}`.localeCompare(`${b.date} ${b.timestamp}`);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [transactions, search, typeFilter, statusFilter, dateFrom, dateTo, sortBy, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('All');
    setStatusFilter('All');
    setDateFrom('');
    setDateTo('');
  };

  const handleExportFiltered = () => {
    const csv = buildTransactionsCsv(filtered);
    downloadCsvFile('paisa_saathi_filtered_transactions.csv', csv);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Transaction ID, UPI Ref ID, or description..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-800"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportFiltered}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
              <span>Export Filtered CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Transaction Type
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-800"
            >
              <option value="All">All Types</option>
              <option value="Credit">Credit (Received)</option>
              <option value="Debit">Debit (Sent)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-800"
            >
              <option value="All">All Statuses</option>
              <option value="Success">Success</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
              <option value="Unmatched">Unmatched</option>
              <option value="Suspicious">Suspicious</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-2">
            <span className="text-xs text-slate-500 tabular-nums">
              Showing {filtered.length} of {transactions.length}
            </span>
            {(search || typeFilter !== 'All' || statusFilter !== 'All' || dateFrom || dateTo) && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Transactions Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">
              No transactions match your current filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-lg bg-blue-900 text-white text-xs font-semibold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Transaction ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Date</span>
                      <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Amount</span>
                      <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('type')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Type</span>
                      <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">UPI Reference ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Status</span>
                      <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {tx.transactionId}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateShort(tx.date)} · {tx.timestamp}
                    </td>
                    <td className="py-3 px-4 text-slate-800 max-w-xs truncate">
                      {tx.description}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-xs font-semibold whitespace-nowrap tabular-nums ${
                        tx.type === 'Credit' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'Credit' ? '+' : '−'}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {tx.type}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {tx.upiRefId}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusIndicator status={tx.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Transaction Detail Drawer / Modal */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setSelectedTx(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {selectedTx.transactionId}
                </p>
                <h3 className="mt-1 font-display font-semibold text-lg text-slate-900">
                  Transaction Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                aria-label="Close transaction details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 border-y border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Amount ({selectedTx.type})</p>
                <p className="mt-1 text-2xl font-display font-bold text-slate-900 tabular-nums">
                  {formatINR(selectedTx.amount, true)}
                </p>
              </div>
              <StatusIndicator status={selectedTx.status} />
            </div>

            <dl className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-slate-500">Date & Time</dt>
                <dd className="mt-1 font-medium text-slate-900 tabular-nums">
                  {formatDateShort(selectedTx.date)} at {selectedTx.timestamp}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">UPI Reference ID</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900">
                  {selectedTx.upiRefId}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Description</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {selectedTx.description}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Counterparty</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {selectedTx.counterparty || 'Walk-in / Customer'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Record Source</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {formatSourceLabel(selectedTx.source)}
                </dd>
              </div>
            </dl>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
