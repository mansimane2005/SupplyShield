const STYLES = {
  HIGH: {
    label: 'HIGH',
    className: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    dot: 'bg-rose-400',
  },
  MEDIUM: {
    label: 'MEDIUM',
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
  },
  LOW: {
    label: 'LOW',
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
  },
  UNKNOWN: {
    label: 'N/A',
    className: 'border-slate-600 bg-slate-800 text-slate-300',
    dot: 'bg-slate-400',
  },
};

export default function RiskBadge({ level = 'UNKNOWN', size = 'sm' }) {
  const style = STYLES[String(level).toUpperCase()] || STYLES.UNKNOWN;
  const padding = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${padding} ${style.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
