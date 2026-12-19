const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

const getStockBadge = (currentStock, minimumStock) => {
  if (currentStock === 0) {
    return {
      label: 'Out of Stock',
      className: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    };
  }
  if (currentStock <= minimumStock) {
    return {
      label: 'Low Stock',
      className: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    };
  }
  return {
    label: 'In Stock',
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  };
};

export default function ProductTable({
  products,
  loading,
  hasActiveFilters,
  onEdit,
  onDelete,
  onAddProduct,
  onClearFilters,
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-400">Loading inventory records...</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
        <h3 className="text-base font-semibold text-white">
          {hasActiveFilters ? 'No matching products found' : 'No products in inventory yet'}
        </h3>
        <p className="mt-2 text-sm text-slate-400">
          {hasActiveFilters
            ? 'Try adjusting your search query or category filter.'
            : 'Add your first product to start monitoring stock levels in SupplyShield.'}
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
              onClick={onAddProduct}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
            >
              + Add Product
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
              <th scope="col" className="px-5 py-3.5">Product</th>
              <th scope="col" className="px-4 py-3.5">SKU</th>
              <th scope="col" className="px-4 py-3.5">Category</th>
              <th scope="col" className="px-4 py-3.5">Supplier</th>
              <th scope="col" className="px-4 py-3.5 text-right">Stock</th>
              <th scope="col" className="px-4 py-3.5 text-right">Min Stock</th>
              <th scope="col" className="px-4 py-3.5 text-right">Avg Demand/Day</th>
              <th scope="col" className="px-4 py-3.5 text-right">Unit Price</th>
              <th scope="col" className="px-4 py-3.5">Status</th>
              <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {products.map((product) => {
              const badge = getStockBadge(product.currentStock, product.minimumStock);
              return (
                <tr key={product._id} className="transition hover:bg-slate-800/40">
                  <td className="px-5 py-4">
                    <div className="font-medium text-white">{product.productName}</div>
                    {product.description ? (
                      <div className="mt-0.5 max-w-xs truncate text-xs text-slate-400">
                        {product.description}
                      </div>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">
                    <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-xs text-slate-300">
                      {product.sku}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                    {product.category}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-300">
                    {product.supplier && typeof product.supplier === 'object' ? (
                      <div>
                        <div className="font-medium text-slate-200">
                          {product.supplier.supplierName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {product.supplier.supplierCode}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-white">
                    {product.currentStock}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right text-slate-300">
                    {product.minimumStock}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right text-slate-300">
                    {product.averageDailyDemand}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-slate-200">
                    {currencyFormatter.format(product.unitPrice ?? 0)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-700 hover:text-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(product)}
                        className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
