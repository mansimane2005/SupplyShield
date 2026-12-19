import { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import HomePage from './pages/HomePage.jsx';
import InventoryPage from './pages/InventoryPage.jsx';
import SuppliersPage from './pages/SuppliersPage.jsx';
import RiskIntelligencePage from './pages/RiskIntelligencePage.jsx';
import PurchaseOrdersPage from './pages/PurchaseOrdersPage.jsx';
import AlertsPage from './pages/AlertsPage.jsx';
import { fetchAlertSummary } from './services/alertService.js';

const VALID_PAGES = new Set([
  'overview',
  'inventory',
  'suppliers',
  'risks',
  'purchase-orders',
  'alerts',
]);

const getPageFromHash = () => {
  const hash = window.location.hash.replace('#', '').trim().toLowerCase();
  return VALID_PAGES.has(hash) ? hash : 'overview';
};

export default function App() {
  const [activePage, setActivePage] = useState(getPageFromHash);
  const [unreadAlertCount, setUnreadAlertCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await fetchAlertSummary();
      setUnreadAlertCount(res.data?.unreadCount ?? 0);
    } catch {
      // Keep previous badge count silently if summary endpoint is temporarily unreachable
    }
  }, []);

  useEffect(() => {
    refreshUnreadCount();
  }, [activePage, refreshUnreadCount]);

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(getPageFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleNavigate = (page) => {
    const target = VALID_PAGES.has(page) ? page : 'overview';
    setActivePage(target);
    window.location.hash = target;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        unreadAlertCount={unreadAlertCount}
      />
      {activePage === 'inventory' ? (
        <InventoryPage />
      ) : activePage === 'suppliers' ? (
        <SuppliersPage />
      ) : activePage === 'risks' ? (
        <RiskIntelligencePage onNavigate={handleNavigate} />
      ) : activePage === 'purchase-orders' ? (
        <PurchaseOrdersPage />
      ) : activePage === 'alerts' ? (
        <AlertsPage
          onNavigate={handleNavigate}
          onUnreadCountChange={setUnreadAlertCount}
        />
      ) : (
        <HomePage onNavigate={handleNavigate} />
      )}
    </div>
  );
}
