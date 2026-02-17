import { forwardRef } from 'react';

const InputField = forwardRef(({
  label,
  icon: Icon,
  error,
  className = '',
  wrapperClass = '',
  type = 'text',
  ...props
}, ref) => {
  return (
    <div className={`space-y-1.5 ${wrapperClass}`}>
      {label && (
        <label className="block text-sm font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
        )}
        <input
          ref={ref}
          type={type}
          className={`
            w-full bg-[var(--glass-bg)] backdrop-blur-sm
            border border-[var(--glass-border)] rounded-xl
            text-[var(--text)] placeholder:text-[var(--text-muted)]
            transition-all duration-200
            focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 focus:border-[var(--primary)]
            disabled:opacity-50 disabled:cursor-not-allowed
            ${Icon ? 'pl-11 pr-4' : 'px-4'} py-3 text-sm
            ${error ? 'border-[var(--t-danger)] ring-1 ring-[var(--t-danger)]/30' : ''}
            ${className}
          `}
          {...props}
        />
      </div>
      {error && (
        <p className="text-xs text-[var(--t-danger)] mt-1">{error}</p>
      )}
    </div>
  );
});

InputField.displayName = 'InputField';
export default InputField;
