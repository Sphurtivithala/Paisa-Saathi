import { Download, Menu, UploadCloud } from 'lucide-react';
import type { NavPage } from './Sidebar';

interface TopBarProps {
  activePage: NavPage;
  uploadedFileName: string | null;
  totalTransactions: number;
  onOpenMobileMenu: () => void;
  onNavigate: (page: NavPage) => void;
}

const PAGE_LABELS: Record<NavPage, { section: string; subtitle: string }> = {
  dashboard: {
    section: 'Overview Dashboard',
    subtitle: 'Daily UPI collections, settlements, and flagged items',
  },
  upload: {
    section: 'Upload Bank Statement',
    subtitle: 'Import CSV statements for ledger sync and reconciliation',
  },
  transactions: {
    section: 'Transactions',
    subtitle: 'Search, filter, and inspect all UPI payment records',
  },
  reconciliation: {
    section: 'Transaction Reconciliation',
    subtitle: 'Compare merchant records with bank settlement entries',
  },
  anomalies: {
    section: 'Anomaly Detection',
    subtitle: 'Isolation Forest analysis for unusual transaction patterns',
  },
};

export function TopBar({
  activePage,
  uploadedFileName,
  totalTransactions,
  onOpenMobileMenu,
  onNavigate,
}: TopBarProps) {
  const meta = PAGE_LABELS[activePage];

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="hidden sm:inline font-medium text-slate-700">
              Paisa Saathi
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="font-display font-semibold text-base sm:text-lg text-slate-900 truncate">
              {meta.section}
            </h1>
          </div>
          <p className="hidden md:block text-xs text-slate-500 truncate">
            {meta.subtitle}
            {' · '}
            <span className="tabular-nums">{totalTransactions} records</span>
            {uploadedFileName ? ` · Latest import: ${uploadedFileName}` : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <a
          href="/api/export/transactions"
          className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export CSV</span>
        </a>

        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2"
        >
          <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Upload Statement</span>
        </button>
      </div>
    </header>
  );
}
