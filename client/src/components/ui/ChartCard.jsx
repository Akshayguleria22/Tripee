import GlassCard from './GlassCard';

export default function ChartCard({ title, subtitle, children, className = '' }) {
  return (
    <GlassCard className={className} hover={false}>
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-[var(--text)]">{title}</h3>
        {subtitle && <p className="text-sm text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
      </div>
      <div className="h-64 min-h-64 min-w-0 w-full">
        {children}
      </div>
    </GlassCard>
  );
}
