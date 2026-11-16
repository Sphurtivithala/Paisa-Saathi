import type { AnomalyItem, AnomalySummary, Transaction } from '../../src/types/finance.ts';

interface FeatureVector {
  values: number[];
  amountRatioToMedian: number;
  dailyFrequency: number;
  hourOfDay: number;
  zScore: number;
}

interface ITreeNode {
  splitFeature: number;
  splitValue: number;
  left: ITreeNode | null;
  right: ITreeNode | null;
  size: number;
}

// Deterministic PRNG (Mulberry32) so demo scores are reproducible across runs
function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function harmonicNumber(i: number): number {
  return Math.log(i) + 0.5772156649;
}

function averagePathLength(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * harmonicNumber(n - 1) - (2 * (n - 1)) / n;
}

function buildITree(
  data: number[][],
  height: number,
  maxHeight: number,
  rng: () => number
): ITreeNode {
  if (height >= maxHeight || data.length <= 1) {
    return { splitFeature: -1, splitValue: 0, left: null, right: null, size: data.length };
  }

  const numFeatures = data[0].length;
  const featureOrder = Array.from({ length: numFeatures }, (_, i) => i);
  // Shuffle feature indices
  for (let i = featureOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [featureOrder[i], featureOrder[j]] = [featureOrder[j], featureOrder[i]];
  }

  for (const feat of featureOrder) {
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const row of data) {
      if (row[feat] < minVal) minVal = row[feat];
      if (row[feat] > maxVal) maxVal = row[feat];
    }

    if (maxVal - minVal > 1e-9) {
      const splitValue = minVal + rng() * (maxVal - minVal);
      const leftData: number[][] = [];
      const rightData: number[][] = [];
      for (const row of data) {
        if (row[feat] < splitValue) leftData.push(row);
        else rightData.push(row);
      }
      return {
        splitFeature: feat,
        splitValue,
        left: buildITree(leftData, height + 1, maxHeight, rng),
        right: buildITree(rightData, height + 1, maxHeight, rng),
        size: data.length,
      };
    }
  }

  return { splitFeature: -1, splitValue: 0, left: null, right: null, size: data.length };
}

function pathLength(point: number[], node: ITreeNode, currentHeight: number): number {
  if (node.splitFeature === -1 || node.left === null || node.right === null) {
    return currentHeight + averagePathLength(node.size);
  }
  if (point[node.splitFeature] < node.splitValue) {
    return pathLength(point, node.left, currentHeight + 1);
  }
  return pathLength(point, node.right, currentHeight + 1);
}

function median(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function parseHour(timestamp: string): number {
  const parts = timestamp.split(':');
  const h = Number.parseInt(parts[0] ?? '12', 10);
  return Number.isFinite(h) && h >= 0 && h <= 23 ? h : 12;
}

export function runIsolationForest(transactions: Transaction[]): AnomalySummary {
  if (transactions.length === 0) {
    return {
      totalAnalyzed: 0,
      anomalyCount: 0,
      normalCount: 0,
      suspiciousCount: 0,
      threshold: 0.58,
      modelName: 'Isolation Forest (100 trees, sub-sample 32)',
      lastRunAt: new Date().toISOString(),
      items: [],
    };
  }

  const amounts = transactions.map((t) => t.amount);
  const sortedAmounts = [...amounts].sort((a, b) => a - b);
  const medAmount = Math.max(median(sortedAmounts), 1);
  const meanAmount = amounts.reduce((sum, a) => sum + a, 0) / amounts.length;
  const variance =
    amounts.reduce((sum, a) => sum + (a - meanAmount) ** 2, 0) /
    Math.max(amounts.length, 1);
  const stdDev = Math.max(Math.sqrt(variance), 1);

  const dayCounts = new Map<string, number>();
  for (const tx of transactions) {
    dayCounts.set(tx.date, (dayCounts.get(tx.date) ?? 0) + 1);
  }
  const avgDailyFreq =
    Array.from(dayCounts.values()).reduce((s, v) => s + v, 0) /
    Math.max(dayCounts.size, 1);

  // Extract normalized numerical features for Isolation Forest
  const featureVectors: FeatureVector[] = transactions.map((tx) => {
    const hour = parseHour(tx.timestamp);
    const dailyFreq = dayCounts.get(tx.date) ?? 1;
    const zScore = (tx.amount - meanAmount) / stdDev;
    const amountRatio = tx.amount / medAmount;
    const offHoursScore = hour < 6 || hour >= 22 ? 1.5 : 0;
    const logAmount = Math.log1p(tx.amount);
    const isDebit = tx.type === 'Debit' ? 1 : 0;

    return {
      values: [
        logAmount,
        Math.max(zScore, -2),
        offHoursScore,
        dailyFreq / Math.max(avgDailyFreq, 1),
        isDebit * 0.5,
      ],
      amountRatioToMedian: Number(amountRatio.toFixed(1)),
      dailyFrequency: dailyFreq,
      hourOfDay: hour,
      zScore: Number(zScore.toFixed(2)),
    };
  });

  const numTrees = 100;
  const sampleSize = Math.min(32, transactions.length);
  const maxHeight = Math.ceil(Math.log2(Math.max(sampleSize, 2)));
  const rng = createSeededRng(20261116);
  const matrix = featureVectors.map((fv) => fv.values);

  const forest: ITreeNode[] = [];
  for (let t = 0; t < numTrees; t++) {
    const indices = Array.from({ length: matrix.length }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const sample = indices.slice(0, sampleSize).map((idx) => matrix[idx]);
    forest.push(buildITree(sample, 0, maxHeight, rng));
  }

  const cNorm = Math.max(averagePathLength(sampleSize), 1);
  const threshold = 0.57;

  const items: AnomalyItem[] = transactions.map((tx, idx) => {
    const fv = featureVectors[idx];
    const totalPath = forest.reduce(
      (sum, tree) => sum + pathLength(fv.values, tree, 0),
      0
    );
    const avgPath = totalPath / numTrees;
    const rawScore = Math.pow(2, -avgPath / cNorm);
    const anomalyScore = Number(Math.min(Math.max(rawScore, 0), 1).toFixed(3));

    const reasons: string[] = [];
    if (fv.amountRatioToMedian >= 6 || fv.zScore >= 1.8) {
      reasons.push(
        `Transaction amount (₹${tx.amount.toLocaleString('en-IN')}) is ${fv.amountRatioToMedian}× higher than your typical median ticket of ₹${Math.round(medAmount).toLocaleString('en-IN')}.`
      );
    }
    if (fv.hourOfDay < 6 || fv.hourOfDay >= 22) {
      reasons.push(
        `Recorded during unusual off-business hours (${tx.timestamp}), outside normal 06:00–22:00 shop activity.`
      );
    }
    if (fv.dailyFrequency >= Math.max(avgDailyFreq * 1.65, 5)) {
      reasons.push(
        `Elevated daily transaction volume (${fv.dailyFrequency} transactions on ${tx.date} vs ${avgDailyFreq.toFixed(1)} daily average).`
      );
    }
    if (tx.status === 'Suspicious') {
      reasons.push(
        'Counterparty VPA or ledger entry was previously flagged for manual verification.'
      );
    }

    const isAnomaly =
      anomalyScore >= threshold ||
      (reasons.length >= 1 && (fv.zScore >= 1.5 || tx.status === 'Suspicious'));

    if (isAnomaly && reasons.length === 0) {
      reasons.push(
        `Combined amount, timing, and ${tx.type.toLowerCase()} pattern isolated early in decision trees (score ${anomalyScore}).`
      );
    }

    const explanation = isAnomaly
      ? reasons.join(' ')
      : 'Within expected daily range for amount, timing, and transaction frequency.';

    return {
      id: `anom-${tx.id}`,
      transactionId: tx.transactionId,
      date: tx.date,
      timestamp: tx.timestamp,
      description: tx.description,
      amount: tx.amount,
      type: tx.type,
      upiRefId: tx.upiRefId,
      anomalyScore,
      isAnomaly,
      classification: isAnomaly ? 'Potentially Unusual' : 'Normal',
      reasons,
      explanation,
      features: {
        amountRatioToMedian: fv.amountRatioToMedian,
        dailyFrequency: fv.dailyFrequency,
        hourOfDay: fv.hourOfDay,
        zScore: fv.zScore,
      },
    };
  });

  // Sort so flagged anomalies appear first, ordered by anomaly score descending
  items.sort((a, b) => {
    if (a.isAnomaly !== b.isAnomaly) return a.isAnomaly ? -1 : 1;
    return b.anomalyScore - a.anomalyScore;
  });

  const anomalyCount = items.filter((i) => i.isAnomaly).length;
  const normalCount = items.length - anomalyCount;
  const suspiciousCount = transactions.filter((t) => t.status === 'Suspicious').length;

  return {
    totalAnalyzed: items.length,
    anomalyCount,
    normalCount,
    suspiciousCount,
    threshold,
    modelName: 'Isolation Forest (100 trees, sub-sample 32)',
    lastRunAt: new Date().toISOString(),
    items,
  };
}
