import { useCallback, useEffect, useState } from 'react';
import { Sidebar, type NavPage } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AnomalyDetectionPage } from './pages/AnomalyDetectionPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReconciliationPage } from './pages/ReconciliationPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { UploadStatementPage } from './pages/UploadStatementPage';
import { financeApi } from './services/api';
import type { DashboardSummary } from './types/finance';

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await financeApi.getDashboard();
      setDashboard(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleDataUpdated = useCallback(async () => {
    setRefreshTrigger((n) => n + 1);
    await loadDashboard();
  }, [loadDashboard]);

  const handleResetDemo = async () => {
    try {
      setResetting(true);
      await financeApi.resetDemoData();
      await handleDataUpdated();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onResetDemo={handleResetDemo}
        resetting={resetting}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          uploadedFileName={dashboard?.uploadedFileName ?? null}
          totalTransactions={dashboard?.totalTransactions ?? 0}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNavigate={setActivePage}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardPage
              data={dashboard}
              loading={loading}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'upload' && (
            <UploadStatementPage onDataUpdated={handleDataUpdated} />
          )}

          {activePage === 'transactions' && (
            <TransactionsPage refreshTrigger={refreshTrigger} />
          )}

          {activePage === 'reconciliation' && (
            <ReconciliationPage
              refreshTrigger={refreshTrigger}
              onDataUpdated={handleDataUpdated}
            />
          )}

          {activePage === 'anomalies' && (
            <AnomalyDetectionPage
              refreshTrigger={refreshTrigger}
              onDataUpdated={handleDataUpdated}
            />
          )}
        </main>
      </div>
    </div>
  );
}
