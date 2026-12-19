import { useEffect, useState } from 'react';
import RiskBadge from './RiskBadge.jsx';
import { fetchRiskByProductId } from '../services/riskService.js';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

export default function RiskDetailModal({ productId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!productId) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    setDetail(null);

    fetchRiskByProductId(productId)
      .then((res) => {
        if (active) setDetail(res.data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message ||
              err.message ||
              'Failed to load risk breakdown.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    if (!productId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [productId, onClose]);

  if (!productId) return null;

  const calcs = detail?.calculations;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="risk-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="risk-detail-title" className="text-lg font-semibold text-white">
                {detail ? detail.productName : 'Risk Analysis Breakdown'}
              </h2>
              {detail ? <RiskBadge level={detail.riskLevel} size="md" /> : null}
            </div>
            {detail ? (
              <p className="mt-1 text-xs text-slate-400">
                SKU: <span className="font-mono text-slate-300">{detail.sku}</span> ·
                Category: {detail.category}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-sm text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label="Close detail view"
          >
            ✕
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-400">
              Loading live calculation details...
            </p>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : detail ? (
            <>
              {detail.warnings?.length > 0 ? (
                <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                  <p className="font-semibold">Data Warnings</p>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-amber-100">
                    {detail.warnings.map((warning, idx) => (
                      <li key={idx}>{warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Top Summary Inputs */}
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Current Stock
                  </p>
                  <p className="mt-1 text-lg font-semibold text-white">
                    {detail.currentStock}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Safety / Min Stock
                  </p>
                  <p className="mt-1 text-lg font-semibold text-white">
                    {detail.safetyStock}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Avg Daily Demand
                  </p>
                  <p className="mt-1 text-lg font-semibold text-white">
                    {detail.averageDailyDemand}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Unit Price
                  </p>
                  <p className="mt-1 text-lg font-semibold text-white">
                    {currencyFormatter.format(detail.unitPrice)}
                  </p>
                </div>
              </div>

              {/* A & B: Stockout Risk & Days of Coverage */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    Stockout Risk &amp; Days of Coverage
                  </h3>
                  <RiskBadge level={detail.stockoutRisk} />
                </div>
                <p className="text-xs text-slate-400">
                  Formula: <code className="text-indigo-300">{calcs.daysOfCoverage.formula}</code>
                </p>
                <p className="text-sm text-slate-200">
                  Result:{' '}
                  <strong>
                    {detail.daysOfCoverage !== null
                      ? `${detail.daysOfCoverage} days`
                      : 'N/A (average daily demand is 0)'}
                  </strong>
                  {detail.supplier?.averageLeadTimeDays !== null &&
                  detail.supplier?.averageLeadTimeDays !== undefined
                    ? ` vs Lead Time ${detail.supplier.averageLeadTimeDays} days`
                    : ''}
                </p>
                <p className="text-xs text-slate-300">{calcs.stockoutRisk.reason}</p>
              </section>

              {/* C: Supplier Risk */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">Supplier Risk</h3>
                  <RiskBadge level={detail.supplierRisk} />
                </div>
                {detail.supplier ? (
                  <>
                    <p className="text-sm text-slate-200">
                      {detail.supplier.supplierName} (
                      <span className="font-mono text-xs text-slate-400">
                        {detail.supplier.supplierCode}
                      </span>
                      ) — Reliability Score:{' '}
                      <strong>{detail.supplier.reliabilityScore}/100</strong>
                    </p>
                    <p className="text-xs text-slate-400">
                      Delivery (70%):{' '}
                      {detail.supplier.reliabilityBreakdown.deliveryContribution} +
                      Quality (30%):{' '}
                      {detail.supplier.reliabilityBreakdown.qualityContribution}
                    </p>
                  </>
                ) : null}
                <p className="text-xs text-slate-300">{calcs.supplierRisk.reason}</p>
              </section>

              {/* D: Reorder Recommendation */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    Reorder Recommendation
                  </h3>
                  <span
                    className={`text-sm font-semibold ${
                      detail.reorderRequired ? 'text-indigo-300' : 'text-emerald-300'
                    }`}
                  >
                    {detail.recommendedReorderQuantity} unit(s)
                  </span>
                </div>
                <p className="text-xs text-slate-400 break-words">
                  Formula:{' '}
                  <code className="text-indigo-300">
                    {calcs.reorderRecommendation.formula}
                  </code>
                </p>
                <dl className="grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Lead-Time Demand</dt>
                    <dd>
                      {calcs.reorderRecommendation.inputs.averageDailyDemand} ×{' '}
                      {calcs.reorderRecommendation.inputs.averageLeadTimeDays}d ={' '}
                      <strong>{calcs.reorderRecommendation.leadTimeDemand}</strong>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Target Stock (Lead-Time + Safety)</dt>
                    <dd>
                      {calcs.reorderRecommendation.leadTimeDemand} +{' '}
                      {calcs.reorderRecommendation.inputs.safetyStock} ={' '}
                      <strong>{calcs.reorderRecommendation.targetStockLevel}</strong>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Raw Deficit (Target − Current)</dt>
                    <dd>
                      <strong>{calcs.reorderRecommendation.rawReorderQuantity}</strong>{' '}
                      (rounded up to{' '}
                      <strong>{detail.recommendedReorderQuantity}</strong>)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Estimated Reorder Value</dt>
                    <dd>
                      <strong>{currencyFormatter.format(detail.estimatedReorderCost)}</strong>
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Classification Reasons */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-2">
                <h3 className="text-sm font-semibold text-white">
                  Explanation Summary
                </h3>
                <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
                  {detail.reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              </section>
            </>
          ) : null}
        </div>

        <div className="flex justify-end border-t border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
