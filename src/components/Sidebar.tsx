import { useState } from 'react';
import {
  ArrowLeftRight,
  FileSpreadsheet,
  GitCompareArrows,
  LayoutDashboard,
  RotateCcw,
  ShieldAlert,
  UploadCloud,
  X,
} from 'lucide-react';

export type NavPage =
  | 'dashboard'
  | 'upload'
  | 'transactions'
  | 'reconciliation'
  | 'anomalies';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onResetDemo: () => void;
  resetting: boolean;
}

const NAV_ITEMS: {
  id: NavPage;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload Statement', icon: UploadCloud },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'reconciliation', label: 'Reconciliation', icon: GitCompareArrows },
  { id: 'anomalies', label: 'Anomaly Detection', icon: ShieldAlert },
];

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  onResetDemo,
  resetting,
}: SidebarProps) {
  const [imgError, setImgError] = useState(false);

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 rounded-md"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-900 to-purple-800 flex items-center justify-center text-white font-display font-bold text-sm shrink-0">
            ₹
          </div>
          <span className="font-display font-bold text-lg tracking-tight text-slate-900 whitespace-nowrap">
            Paisa Saathi
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 ${
                isActive
                  ? 'bg-blue-950 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-purple-200' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="pt-5 mt-5 border-t border-slate-200 space-y-1">
          <a
            href="/api/export/transactions"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" />
            <span>Export Ledger CSV</span>
          </a>

          <button
            type="button"
            onClick={onResetDemo}
            disabled={resetting}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RotateCcw
              className={`w-4 h-4 shrink-0 text-slate-500 ${
                resetting ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            />
            <span>{resetting ? 'Resetting Data...' : 'Reset Demo Data'}</span>
          </button>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-3">
          {!imgError ? (
            <img
              src="/src/assets/images/merchant_avatar_1794832930228.jpg"
              alt="Ramesh Kirana Store owner portrait"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-purple-900 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
              RK
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              Ramesh Kirana Store
            </p>
            <p className="text-xs text-slate-500 truncate">
              UPI Merchant · Synthetic Demo
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 flex">{navContent}</div>
        </div>
      )}
    </>
  );
}
