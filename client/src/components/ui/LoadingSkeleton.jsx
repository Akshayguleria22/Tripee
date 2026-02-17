import { memo } from 'react';

const LoadingSkeleton = memo(function LoadingSkeleton({ className = '', count = 1, type = 'card' }) {
  const skeletons = Array.from({ length: count }, (_, i) => i);

  if (type === 'card') {
    return skeletons.map((i) => (
      <div
        key={i}
        className={`bg-[var(--card)] backdrop-blur-xl border border-[var(--glass-border)] rounded-2xl overflow-hidden animate-pulse ${className}`}
      >
        <div className="h-52 bg-[var(--surface)]" />
        <div className="p-4 space-y-3">
          <div className="h-5 bg-[var(--surface)] rounded-lg w-3/4" />
          <div className="h-4 bg-[var(--surface)] rounded-lg w-1/2" />
          <div className="h-3 bg-[var(--surface)] rounded-lg w-1/3" />
        </div>
      </div>
    ));
  }

  if (type === 'line') {
    return skeletons.map((i) => (
      <div key={i} className={`h-4 bg-[var(--surface)] rounded-lg animate-pulse ${className}`} />
    ));
  }

  if (type === 'avatar') {
    return skeletons.map((i) => (
      <div key={i} className={`h-12 w-12 rounded-full bg-[var(--surface)] animate-pulse ${className}`} />
    ));
  }

  return null;
});

export default LoadingSkeleton;
