const getTierStyle = (score) => {
  if (score >= 85) {
    return {
      label: 'High',
      badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      bar: 'bg-emerald-400',
    };
  }
  if (score >= 65) {
    return {
      label: 'Moderate',
      badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
      bar: 'bg-amber-400',
    };
  }
  return {
    label: 'Low',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    bar: 'bg-rose-400',
  };
};

export default function ReliabilityBadge({ score = 0, breakdown = null }) {
  const clamped = Math.min(100, Math.max(0, Number(score) || 0));
  const style = getTierStyle(clamped);

  const tooltip = breakdown
    ? `Delivery (70%): ${breakdown.deliveryContribution} + Quality (30%): ${breakdown.qualityContribution} = ${clamped}`
    : `Reliability Score: ${clamped}/100`;

  return (
    <div className="min-w-[130px] space-y-1.5" title={tooltip}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-white">
          {clamped.toFixed(1)}<span className="text-slate-500">/100</span>
        </span>
        <span
          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.badge}`}
        >
          {style.label}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all ${style.bar}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
