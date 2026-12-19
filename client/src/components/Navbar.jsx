const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'suppliers', label: 'Suppliers' },
  { id: 'risks', label: 'Risk Intelligence' },
  { id: 'purchase-orders', label: 'Purchase Orders' },
  { id: 'alerts', label: 'Alerts' },
];

export default function Navbar({
  activePage = 'overview',
  onNavigate,
  unreadAlertCount = 0,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <button
          type="button"
          onClick={() => onNavigate?.('overview')}
          className="flex items-center gap-3 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white shadow-sm">
            SS
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">
              SupplyShield
            </span>
            <p className="text-xs text-slate-400">
              Risk Intelligence &amp; Inventory Monitoring
            </p>
          </div>
        </button>

        <nav className="flex flex-wrap items-center gap-1.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            const showBadge = item.id === 'alerts' && unreadAlertCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate?.(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {showBadge ? (
                  <span
                    className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                      isActive
                        ? 'bg-white text-indigo-700'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {unreadAlertCount > 99 ? '99+' : unreadAlertCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
