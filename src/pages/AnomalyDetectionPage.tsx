import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Info, Play } from 'lucide-react';
import { StatusIndicator } from '../components/StatusIndicator';
import { financeApi } from '../services/api';
import type { AnomalySummary } from '../types/finance';
import { formatDateShort, formatINR, formatTimestampLabel } from '../utils/formatters';

interface AnomalyDetectionPageProps {
  refreshTrigger: number;
  onDataUpdated: () => Promise<void>;
}

export function AnomalyDetectionPage({
  refreshTrigger,
  onDataUpdated,
}: AnomalyDetectionPageProps) {
  const [summary, setSummary] = useState<AnomalySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [viewMode, setViewMode] = useState<'flagged' | 'all'>('flagged');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const data = await financeApi.getAnomalies();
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

  const handleRunModel = async () => {
    try {
      setRunning(true);
      const data = await financeApi.runAnomalyDetection();
      setSummary(data);
      await onDataUpdated();
    } finally {
      setRunning(false);
    }
  };

  const displayedItems = useMemo(() => {
    if (!summary) return [];
    return viewMode === 'flagged'
      ? summary.items.filter((i) => i.isAnomaly)
      : summary.items;
  }, [summary, viewMode]);

  const scatterData = useMemo(() => {
    if (!summary) return [];
    return summary.items.map((item) => ({
      transactionId: item.transactionId,
      amount: item.amount,
      score: item.anomalyScore,
      isAnomaly: item.isAnomaly,
      description: item.description,
    }));
  }, [summary]);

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
      {/* KPI Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Transactions Analyzed</p>
          <p className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {summary.totalAnalyzed}
          </p>
          <p className="mt-1 text-xs text-slate-500">{summary.modelName}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Potential Anomalies</p>
          <p className="mt-2 text-2xl font-display font-bold text-red-700 tabular-nums">
            {summary.anomalyCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Score ≥ {summary.threshold} or statistical outlier
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Normal Transactions</p>
          <p className="mt-2 text-2xl font-display font-bold text-emerald-700 tabular-nums">
            {summary.normalCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Consistent with daily merchant pattern
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Suspicious Ledger Flags</p>
          <p className="mt-2 text-2xl font-display font-bold text-purple-900 tabular-nums">
            {summary.suspiciousCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Marked for merchant verification
          </p>
        </div>
      </section>

      {/* Advisory Notice */}
      <section className="bg-slate-100/80 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-900 mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          <span className="font-semibold text-slate-900">
            Responsible ML Note:
          </span>{' '}
          An anomaly score only highlights a potentially unusual transaction
          pattern (such as a sudden high-value transfer or off-hours activity). It
          is not an automatic confirmation of fraud—always review the explanation
          and verify with your customer or bank statement.
        </p>
      </section>

      {/* Outlier Visualization & Run Action */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">
              Isolation Forest Anomaly Score vs Transaction Amount
            </h2>
            <p className="text-xs text-slate-500">
              Transactions above the threshold line ({summary.threshold}) are isolated faster by random decision trees
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 hidden sm:inline">
              Updated: {formatTimestampLabel(summary.lastRunAt)}
            </span>
            <button
              type="button"
              onClick={handleRunModel}
              disabled={running}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-800 hover:bg-purple-900 text-white text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{running ? 'Running Model...' : 'Run Isolation Forest'}</span>
            </button>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                type="number"
                dataKey="amount"
                name="Amount"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickFormatter={(v: number) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <YAxis
                type="number"
                dataKey="score"
                name="Anomaly Score"
                domain={[0.3, 0.9]}
                tick={{ fontSize: 11, fill: '#64748B' }}
              />
              <ZAxis range={[64, 64]} />
              <ReferenceLine
                y={summary.threshold}
                stroke="#DC2626"
                strokeDasharray="4 4"
                label={{
                  value: `Threshold (${summary.threshold})`,
                  position: 'insideTopRight',
                  fill: '#DC2626',
                  fontSize: 11,
                }}
              />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as {
                    transactionId: string;
                    amount: number;
                    score: number;
                    description: string;
                    isAnomaly: boolean;
                  };
                  return (
                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm text-xs space-y-1 max-w-xs">
                      <p className="font-mono font-semibold text-slate-900">
                        {pt.transactionId}
                      </p>
                      <p className="text-slate-600 truncate">{pt.description}</p>
                      <p className="font-mono text-slate-800">
                        Amount: {formatINR(pt.amount)} · Score: {pt.score}
                      </p>
                      <p
                        className={`font-semibold ${
                          pt.isAnomaly ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {pt.isAnomaly ? 'Potentially Unusual' : 'Normal'}
                      </p>
                    </div>
                  );
                }}
              />
              <Scatter name="Transactions" data={scatterData}>
                {scatterData.map((entry) => (
                  <Cell
                    key={entry.transactionId}
                    fill={entry.isAnomaly ? '#DC2626' : '#1E3A8A'}
                    fillOpacity={entry.isAnomaly ? 0.9 : 0.65}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Flagged Transactions Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-base text-slate-900">
              {viewMode === 'flagged'
                ? `Flagged Unusual Transactions (${displayedItems.length})`
                : `All Analyzed Transactions (${displayedItems.length})`}
            </h3>
            <p className="text-xs text-slate-500">
              Plain-language explanation for why each entry stood out from baseline patterns
            </p>
          </div>

          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('flagged')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'flagged'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Flagged Only ({summary.anomalyCount})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Analyzed ({summary.totalAnalyzed})
            </button>
          </div>
        </div>

        {displayedItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No potentially unusual transactions were flagged in this scan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Transaction ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date & Time</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    Anomaly Score
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Assessment</th>
                  <th className="py-3 px-4">Why It Was Flagged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {displayedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {item.transactionId}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateShort(item.date)} · {item.timestamp}
                    </td>
                    <td className="py-3 px-4 text-slate-800 max-w-xs truncate">
                      {item.description}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {formatINR(item.amount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {item.anomalyScore.toFixed(3)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusIndicator status={item.classification} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 min-w-[260px]">
                      {item.explanation}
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
