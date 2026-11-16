import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Download } from 'lucide-react';
import type { NavPage } from '../components/Sidebar';
import { StatusIndicator } from '../components/StatusIndicator';
import type { DashboardSummary, TransactionStatus } from '../types/finance';
import { formatDateShort, formatINR } from '../utils/formatters';

interface DashboardPageProps {
  data: DashboardSummary | null;
  loading: boolean;
  onNavigate: (page: NavPage) => void;
}

const STATUS_COLORS: Record<TransactionStatus, string> = {
  Success: '#16A34A',
  Pending: '#D97706',
  Unmatched: '#EA580C',
  Failed: '#DC2626',
  Suspicious: '#991B1B',
};

export function DashboardPage({
  data,
  loading,
  onNavigate,
}: DashboardPageProps) {
  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  const nonZeroStatuses = data.statusDistribution.filter((s) => s.count > 0);

  return (
    <div className="space-y-6">
      {/* Primary Financial Metrics */}
      <section aria-label="Financial overview metrics" className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Transactions</p>
            <p className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
              {data.totalTransactions}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {data.reconciliationPercentage}% matched with bank
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Money Received</p>
            <p className="mt-2 text-2xl font-display font-bold text-emerald-700 tabular-nums">
              {formatINR(data.totalReceived)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              UPI credits excluding failed
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Money Sent</p>
            <p className="mt-2 text-2xl font-display font-bold text-blue-900 tabular-nums">
              {formatINR(data.totalSent)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Net cashflow: {formatINR(data.netBalance)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Successful Payments</p>
            <p className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
              {data.successfulCount}
            </p>
            <p className="mt-1 text-xs text-emerald-700 font-medium tabular-nums">
              {data.totalTransactions > 0
                ? `${Math.round((data.successfulCount / data.totalTransactions) * 100)}% completion rate`
                : '0% completion rate'}
            </p>
          </div>
        </div>

        {/* Exception & Triage Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-left bg-white border border-slate-200 hover:border-amber-300 rounded-xl px-5 py-4 transition-colors flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Transactions</p>
              <p className="mt-1 text-xl font-display font-bold text-amber-700 tabular-nums">
                {data.pendingCount}
              </p>
            </div>
            <span className="text-xs font-medium text-slate-600">
              Awaiting confirmation
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reconciliation')}
            className="text-left bg-white border border-slate-200 hover:border-orange-300 rounded-xl px-5 py-4 transition-colors flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">Unmatched Records</p>
              <p className="mt-1 text-xl font-display font-bold text-orange-700 tabular-nums">
                {data.unmatchedCount}
              </p>
            </div>
            <span className="text-xs font-medium text-blue-900 inline-flex items-center gap-1">
              Review <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('anomalies')}
            className="text-left bg-white border border-slate-200 hover:border-red-300 rounded-xl px-5 py-4 transition-colors flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">
                Potentially Unusual
              </p>
              <p className="mt-1 text-xl font-display font-bold text-red-700 tabular-nums">
                {data.suspiciousCount}
              </p>
            </div>
            <span className="text-xs font-medium text-purple-900 inline-flex items-center gap-1">
              Inspect AI flags <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* Charts Row 1 */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-base text-slate-900">
              Money Received vs Money Sent
            </h2>
            <p className="text-xs text-slate-500">
              Daily UPI credit inflows compared against debit payouts (INR)
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.dailyActivity}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="received"
                  name="Money Received"
                  fill="#1E3A8A"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="sent"
                  name="Money Sent"
                  fill="#7C3AED"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-base text-slate-900">
              Daily Transaction Activity
            </h2>
            <p className="text-xs text-slate-500">
              Number of UPI payments recorded per day
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.dailyActivity}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Transactions"
                  fill="#5B21B6"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Charts Row 2 */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-base text-slate-900">
              Transaction Status Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Breakdown across all recorded entries
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroStatuses}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="45%"
                  innerRadius={50}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {nonZeroStatuses.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [
                    `${Number(value ?? 0)} txns`,
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-base text-slate-900">
              Net Daily Cashflow Trend
            </h2>
            <p className="text-xs text-slate-500">
              Daily net balance movement (Received minus Sent) across recent dates
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.dailyActivity}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="netCashflowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E3A8A" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1E3A8A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${v >= 1000 || v <= -1000 ? `${Math.round(v / 1000)}k` : v}`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="net"
                  name="Net Daily Flow"
                  stroke="#1E3A8A"
                  strokeWidth={2}
                  fill="url(#netCashflowGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Attention Needed Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">
              Transactions Needing Attention
            </h2>
            <p className="text-xs text-slate-500">
              Pending, failed, unmatched, or potentially unusual entries
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/api/export/transactions"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Report</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-blue-900 hover:text-purple-900 inline-flex items-center gap-1"
            >
              <span>View all transactions</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {data.recentAttentionItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            All recorded transactions are settled and verified.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Transaction ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.recentAttentionItems.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {tx.transactionId}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateShort(tx.date)} · {tx.timestamp}
                    </td>
                    <td className="py-3 px-4 text-slate-800 max-w-xs truncate">
                      {tx.description}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {tx.type}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-5 whitespace-nowrap">
                      <StatusIndicator status={tx.status} />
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
