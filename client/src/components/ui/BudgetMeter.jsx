import { memo } from 'react';

const BudgetMeter = memo(function BudgetMeter({ spent = 0, total = 1000, label = 'Budget', currency = '₹' }) {
  const pct = Math.min((spent / total) * 100, 100);
  const color = pct > 90 ? 'var(--t-danger)' : pct > 70 ? 'var(--t-warning)' : 'var(--primary)';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-[var(--text)]">{label}</span>
        <span className="text-[var(--text-secondary)]">
          {currency}{spent.toLocaleString()} / {currency}{total.toLocaleString()}
        </span>
      </div>
      <div className="h-3 rounded-full bg-[var(--glass-bg)] border border-[var(--glass-border)] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <p className="text-xs text-[var(--text-muted)]">{pct.toFixed(0)}% used</p>
    </div>
  );
});

export default BudgetMeter;
