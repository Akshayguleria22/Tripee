import { motion } from 'framer-motion';
import { fadeUpSmall } from '../../utils/motion';

export default function GlassCard({ 
  children, 
  className = '', 
  hover = true,
  glow = false,
  padding = 'p-6',
  animate = true,
  ...props 
}) {
  const Component = animate ? motion.div : 'div';
  const motionProps = animate ? {
    ...fadeUpSmall,
    whileHover: hover ? { y: -4, boxShadow: glow ? 'var(--shadow-glow)' : 'var(--shadow-card)' } : undefined,
  } : {};

  return (
    <Component
      className={`
        bg-[var(--card)] backdrop-blur-xl
        border border-[var(--glass-border)]
        rounded-2xl shadow-[var(--shadow-card)]
        transition-all duration-300
        ${padding}
        ${className}
      `}
      {...motionProps}
      {...props}
    >
      {children}
    </Component>
  );
}
