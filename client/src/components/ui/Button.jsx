import { forwardRef } from 'react';
import { motion } from 'framer-motion';

const variants = {
  primary:   'bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white shadow-[var(--shadow-glow)]',
  secondary: 'bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-strong)] text-[var(--text)] border border-[var(--glass-border)]',
  accent:    'bg-[var(--accent)] hover:bg-[var(--accent-dark)] text-white',
  ghost:     'bg-transparent hover:bg-[var(--glass-bg)] text-[var(--text-secondary)]',
  danger:    'bg-[var(--t-danger)] hover:bg-red-700 text-white',
  outline:   'bg-transparent border-2 border-[var(--primary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white',
};

const sizes = {
  xs: 'px-3 py-1 text-xs rounded-lg',
  sm: 'px-4 py-1.5 text-sm rounded-lg',
  md: 'px-5 py-2.5 text-sm rounded-xl',
  lg: 'px-7 py-3 text-base rounded-xl',
  xl: 'px-9 py-4 text-lg rounded-2xl',
};

const Button = forwardRef(({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  icon: Icon, 
  iconRight: IconRight,
  loading, 
  disabled, 
  className = '', 
  ...props 
}, ref) => {
  const MotionBtn = motion.button;
  return (
    <MotionBtn
      ref={ref}
      whileHover={{ scale: disabled || loading ? 1 : 1.02 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.97 }}
      disabled={disabled || loading}
      className={`
        inline-flex items-center justify-center gap-2 font-semibold
        transition-all duration-200 cursor-pointer
        disabled:opacity-50 disabled:cursor-not-allowed
        ${variants[variant]} ${sizes[size]} ${className}
      `}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : Icon ? <Icon size={size === 'xs' ? 14 : size === 'sm' ? 16 : 18} /> : null}
      {children}
      {IconRight && !loading && <IconRight size={size === 'xs' ? 14 : size === 'sm' ? 16 : 18} />}
    </MotionBtn>
  );
});

Button.displayName = 'Button';
export default Button;
