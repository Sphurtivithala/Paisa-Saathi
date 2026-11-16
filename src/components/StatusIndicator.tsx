import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { ReconciliationStatus, TransactionStatus } from '../types/finance';

interface StatusIndicatorProps {
  status: TransactionStatus | ReconciliationStatus | 'Normal' | 'Potentially Unusual';
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  switch (status) {
    case 'Success':
    case 'Matched':
    case 'Normal':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'Pending':
    case 'Mismatched':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'Unmatched':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
          <HelpCircle className="w-3.5 h-3.5 shrink-0 text-orange-600" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'Suspicious':
    case 'Potentially Unusual':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-red-600" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'Failed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0 text-red-600" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
  }
}
