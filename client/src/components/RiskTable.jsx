import RiskBadge from './RiskBadge.jsx';

export default function RiskTable({
  items,
  loading,
  hasActiveFilters,
  onViewDetails,
  onClearFilters,
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-400">Analyzing inventory and supplier risks...</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
        <h3 className="text-base font-semibold text-white">
          {hasActiveFilters
            ? 'No matching risk records found'
            : 'No products available for risk analysis'}
        </h3>
        <p className="mt-2 text-sm text-slate-400">
          {hasActiveFilters
            ? 'Try changing the risk level filter or search term.'
            : 'Add products in Inventory (and assign suppliers in Suppliers) to generate live risk intelligence.'}
        </p>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Clear Filters
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
          <thead className="bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th scope="col" className="px-5 py-3.5">Product</th>
              <th scope="col" className="px-4 py-3.5">SKU</th>
              <th scope="col" className="px-4 py-3.5 text-right">Current Stock</th>
              <th scope="col" className="px-4 py-3.5 text-right">Days Coverage</th>
              <th scope="col" className="px-4 py-3.5">Supplier</th>
              <th scope="col" className="px-4 py-3.5 text-right">Reliability</th>
              <th scope="col" className="px-4 py-3.5">Risk Level</th>
              <th scope="col" className="px-4 py-3.5 text-right">Recommended Reorder</th>
              <th scope="col" className="px-5 py-3.5 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {items.map((item) => (
              <tr key={item.productId} className="transition hover:bg-slate-800/40">
                <td className="px-5 py-4">
                  <div className="font-medium text-white">{item.productName}</div>
                  {item.warnings?.length > 0 ? (
                    <div className="mt-0.5 text-[11px] text-amber-300/90">
                      {item.missingSupplier
                        ? 'Supplier missing'
                        : item.daysOfCoverage === null
                          ? 'Zero demand'
                          : 'Data warning'}
                    </div>
                  ) : null}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-xs text-slate-300">
                    {item.sku}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-white">
                  {item.currentStock}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right text-slate-200">
                  {item.daysOfCoverage !== null ? (
                    <span>{item.daysOfCoverage}d</span>
                  ) : (
                    <span
                      className="text-xs text-slate-500"
                      title="Average daily demand is 0; division by zero avoided."
                    >
                      N/A (0 demand)
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  {item.supplier ? (
                    <div>
                      <div className="text-sm text-slate-200">
                        {item.supplier.supplierName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Lead time: {item.supplier.averageLeadTimeDays ?? 'N/A'}d
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-amber-300/80">Unassigned</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right">
                  {item.supplier ? (
                    <span className="font-medium text-white">
                      {item.supplier.reliabilityScore}
                      <span className="text-xs text-slate-500">/100</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  <div className="flex flex-col items-start gap-1">
                    <RiskBadge level={item.riskLevel} />
                    {item.riskDrivers?.length > 0 ? (
                      <span className="text-[10px] uppercase tracking-wider text-slate-500">
                        {item.riskDrivers.join(' · ')}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right">
                  {item.recommendedReorderQuantity > 0 ? (
                    <span className="font-semibold text-indigo-300">
                      {item.recommendedReorderQuantity} units
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">0 units</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-right">
                  <button
                    type="button"
                    onClick={() => onViewDetails(item.productId)}
                    className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 hover:text-white"
                  >
                    View Breakdown
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
