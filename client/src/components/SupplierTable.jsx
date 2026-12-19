import ReliabilityBadge from './ReliabilityBadge.jsx';

export default function SupplierTable({
  suppliers,
  loading,
  hasActiveFilters,
  onEdit,
  onDelete,
  onAddSupplier,
  onClearFilters,
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-400">Loading suppliers...</p>
      </div>
    );
  }

  if (suppliers.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
        <h3 className="text-base font-semibold text-white">
          {hasActiveFilters ? 'No matching suppliers found' : 'No suppliers registered yet'}
        </h3>
        <p className="mt-2 text-sm text-slate-400">
          {hasActiveFilters
            ? 'Try adjusting your search query, category, or reliability filter.'
            : 'Add your first supplier to track lead times, delivery rates, and reliability scores.'}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
            >
              Clear Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddSupplier}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
            >
              + Add Supplier
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
          <thead className="bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th scope="col" className="px-5 py-3.5">Supplier</th>
              <th scope="col" className="px-4 py-3.5">Code</th>
              <th scope="col" className="px-4 py-3.5">Contact</th>
              <th scope="col" className="px-4 py-3.5">Category</th>
              <th scope="col" className="px-4 py-3.5 text-right">Lead Time</th>
              <th scope="col" className="px-4 py-3.5 text-right">Delivery Rate</th>
              <th scope="col" className="px-4 py-3.5 text-right">Quality</th>
              <th scope="col" className="px-4 py-3.5 text-center">Products</th>
              <th scope="col" className="px-4 py-3.5">Reliability</th>
              <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {suppliers.map((supplier) => (
              <tr key={supplier._id} className="transition hover:bg-slate-800/40">
                <td className="px-5 py-4">
                  <div className="font-medium text-white">{supplier.supplierName}</div>
                  {supplier.address ? (
                    <div className="mt-0.5 max-w-[200px] truncate text-xs text-slate-400">
                      {supplier.address}
                    </div>
                  ) : null}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-xs text-slate-300">
                    {supplier.supplierCode}
                  </span>
                </td>
                <td className="px-4 py-4">
                  {supplier.contactPerson || supplier.email || supplier.phone ? (
                    <div className="space-y-0.5 text-xs">
                      {supplier.contactPerson ? (
                        <div className="font-medium text-slate-200">
                          {supplier.contactPerson}
                        </div>
                      ) : null}
                      {supplier.email ? (
                        <div className="text-slate-400">{supplier.email}</div>
                      ) : null}
                      {supplier.phone ? (
                        <div className="text-slate-500">{supplier.phone}</div>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                  {supplier.category || <span className="text-slate-500">—</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right text-slate-200">
                  {supplier.averageLeadTimeDays}d
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-white">
                  {supplier.onTimeDeliveryRate}%
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right text-slate-300">
                  {supplier.qualityRating}/5
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-center">
                  <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                    {supplier.productCount ?? 0}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  <ReliabilityBadge
                    score={supplier.reliabilityScore}
                    breakdown={supplier.reliabilityBreakdown}
                  />
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(supplier)}
                      className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-700 hover:text-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(supplier)}
                      className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
