import React from 'react';

export interface BarDatum {
  label: string;
  sublabel?: string;
  count: number;
  percent: number;
  extra?: string;
  accent?: 'torii' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'purple';
}

const ACCENT_BG: Record<NonNullable<BarDatum['accent']>, string> = {
  torii: 'bg-torii',
  cyan: 'bg-cyan-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  purple: 'bg-purple-400',
};

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  tone?: 'blue' | 'emerald' | 'purple' | 'amber' | 'rose' | 'cyan';
}> = ({ label, value, sub, tone = 'blue' }) => {
  const styles: Record<string, string> = {
    blue: 'bg-blue-500/10 border-blue-400/20 text-blue-300',
    emerald: 'bg-emerald-500/10 border-emerald-400/20 text-emerald-300',
    purple: 'bg-purple-500/10 border-purple-400/20 text-purple-300',
    amber: 'bg-amber-500/10 border-amber-400/20 text-amber-300',
    rose: 'bg-rose-500/10 border-rose-400/20 text-rose-300',
    cyan: 'bg-cyan-500/10 border-cyan-400/20 text-cyan-300',
  };

  return (
    <div className={`rounded-xl p-3.5 border ${styles[tone]}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wider opacity-85">{label}</div>
      <div className="text-xl md:text-2xl font-bold text-white mt-1 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-white/60 mt-0.5 truncate">{sub}</div>}
    </div>
  );
};

export const SectionCard: React.FC<{
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, badge, action, children, className = '' }) => (
  <div className={`rounded-xl bg-white/[0.03] border border-white/10 p-4 ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
      <div>
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-white">{title}</h3>
          {badge}
        </div>
        {subtitle && <p className="text-xs text-white/55 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </div>
);

export const TierBadge: React.FC<{ tier: string }> = ({ tier }) => {
  const map: Record<string, { label: string; cls: string }> = {
    core: { label: 'Core', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' },
    occasional: { label: 'Occasional', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30' },
    cut_candidate: { label: 'Cut Candidate', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/30' },
    never_used: { label: 'Never Used', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/30' },
  };
  const cfg = map[tier] || { label: tier, cls: 'bg-white/10 text-white/70 border-white/15' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
};

export const HorizontalBarList: React.FC<{
  items: BarDatum[];
  emptyText?: string;
  maxItems?: number;
}> = ({ items, emptyText = 'No data in selected window.', maxItems }) => {
  const sliced = maxItems ? items.slice(0, maxItems) : items;
  if (sliced.length === 0) {
    return <div className="text-xs text-white/50 py-4 text-center">{emptyText}</div>;
  }

  return (
    <div className="space-y-2.5">
      {sliced.map((item, idx) => {
        const clamped = Math.max(0, Math.min(100, item.percent));
        const barCls = ACCENT_BG[item.accent || 'torii'];
        return (
          <div key={`${item.label}-${idx}`} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <div className="min-w-0 truncate">
                <span className="font-medium text-white/90">{item.label}</span>
                {item.sublabel && <span className="text-white/45 ml-1.5 font-mono text-[11px]">{item.sublabel}</span>}
              </div>
              <div className="shrink-0 flex items-center gap-2 tabular-nums">
                {item.extra && <span className="text-[11px] text-white/50">{item.extra}</span>}
                <span className="text-white/75 font-medium">{item.count.toLocaleString()}</span>
                <span className="text-white/95 font-semibold w-12 text-right">{item.percent.toFixed(1)}%</span>
              </div>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-300 ${barCls}`} style={{ width: `${clamped}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const FunnelBars: React.FC<{
  steps: Array<{
    label: string;
    installs: number;
    total_count: number;
    pct: number;
    sub?: string;
  }>;
  accent?: 'cyan' | 'purple' | 'emerald' | 'amber';
}> = ({ steps, accent = 'cyan' }) => {
  const barCls = ACCENT_BG[accent];
  return (
    <div className="space-y-2.5">
      {steps.map((step, i) => (
        <div key={`${step.label}-${i}`} className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/10 text-[10px] font-bold text-white/80 shrink-0">
                {i + 1}
              </span>
              <span className="font-medium text-white/90 truncate">{step.label}</span>
            </div>
            <div className="shrink-0 flex items-center gap-2.5 tabular-nums">
              {step.sub && <span className="text-[11px] text-white/45">{step.sub}</span>}
              <span className="text-white/70">{step.installs.toLocaleString()} installs</span>
              <span className="text-white/45">({step.total_count.toLocaleString()}x)</span>
              <span className="font-bold text-white w-12 text-right">{step.pct.toFixed(1)}%</span>
            </div>
          </div>
          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barCls}`}
              style={{ width: `${Math.max(0, Math.min(100, step.pct))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export const MiniBarSparkline: React.FC<{
  points: Array<{ label: string; value: number; detail?: string }>;
  color?: string;
  height?: number;
  unit?: string;
}> = ({ points, color = '#38bdf8', height = 92, unit = '' }) => {
  if (!points.length) {
    return <div className="text-xs text-white/45 py-6 text-center">No series points yet.</div>;
  }

  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const width = 600;
  const gap = 2;
  const barW = Math.max(2, (width - gap * (points.length - 1)) / points.length);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-24 overflow-visible" preserveAspectRatio="none">
        {points.map((p, idx) => {
          const h = Math.max(2, (p.value / maxVal) * (height - 8));
          const x = idx * (barW + gap);
          const y = height - h;
          return (
            <rect
              key={`${p.label}-${idx}`}
              x={x}
              y={y}
              width={barW}
              height={h}
              rx={1.5}
              fill={color}
              fillOpacity={0.82}
            >
              <title>{`${p.label}: ${p.value.toLocaleString()}${unit}${p.detail ? ` (${p.detail})` : ''}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="flex justify-between text-[10px] text-white/45 mt-1 font-mono">
        <span>{points[0]?.label}</span>
        <span>Max: {maxVal.toLocaleString()}{unit}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
};

function escapeCsvCell(val: unknown): string {
  let s = val === null || val === undefined ? '' : String(val);
  // Prevent CSV formula injection in Excel / Google Sheets
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
