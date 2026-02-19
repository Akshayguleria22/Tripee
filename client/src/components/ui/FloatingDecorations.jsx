import { motion } from 'framer-motion';
import {
  Globe, Compass, MapPin, Camera, Plane, Map,
  Palmtree, Landmark, Search, Sparkles, Star,
  Binoculars, Ticket, Luggage, Ship, Mountain,
} from 'lucide-react';

/**
 * A set of floating, animated decorative icons that can
 * be placed on any page for a fun cartoonish vibe.
 *
 * @param {'landing'|'visual'|'profile'|'settings'|'default'} variant
 * @param {string} className - Additional wrapper classes
 */

const ICON_SETS = {
  landing: [
    { Icon: Globe, x: '5%', y: '15%', size: 36, delay: 0, color: 'var(--primary)' },
    { Icon: Plane, x: '90%', y: '10%', size: 28, delay: 0.5, color: 'var(--accent)' },
    { Icon: MapPin, x: '85%', y: '55%', size: 24, delay: 1.0, color: '#f59e0b' },
    { Icon: Compass, x: '8%', y: '60%', size: 30, delay: 1.5, color: 'var(--primary)' },
    { Icon: Landmark, x: '92%', y: '80%', size: 26, delay: 2.0, color: '#a78bfa' },
    { Icon: Camera, x: '3%', y: '85%', size: 22, delay: 0.8, color: '#34d399' },
    { Icon: Map, x: '95%', y: '35%', size: 20, delay: 1.2, color: '#fb923c' },
    { Icon: Star, x: '12%', y: '35%', size: 18, delay: 0.3, color: '#fbbf24' },
    { Icon: Ship, x: '78%', y: '25%', size: 22, delay: 1.8, color: '#38bdf8' },
    { Icon: Ticket, x: '15%', y: '78%', size: 20, delay: 2.2, color: '#f472b6' },
  ],
  visual: [
    { Icon: Camera, x: '5%', y: '20%', size: 32, delay: 0, color: 'var(--primary)' },
    { Icon: Search, x: '92%', y: '15%', size: 26, delay: 0.4, color: 'var(--accent)' },
    { Icon: Sparkles, x: '88%', y: '60%', size: 24, delay: 0.8, color: '#fbbf24' },
    { Icon: Globe, x: '6%', y: '70%', size: 28, delay: 1.2, color: '#34d399' },
    { Icon: Binoculars, x: '90%', y: '85%', size: 22, delay: 1.6, color: '#a78bfa' },
    { Icon: Landmark, x: '10%', y: '45%', size: 20, delay: 0.6, color: '#fb923c' },
  ],
  profile: [
    { Icon: Globe, x: '90%', y: '12%', size: 30, delay: 0, color: 'var(--primary)' },
    { Icon: Compass, x: '5%', y: '18%', size: 26, delay: 0.5, color: 'var(--accent)' },
    { Icon: Luggage, x: '92%', y: '50%', size: 24, delay: 1.0, color: '#fbbf24' },
    { Icon: MapPin, x: '7%', y: '55%', size: 22, delay: 1.5, color: '#34d399' },
    { Icon: Plane, x: '88%', y: '80%', size: 20, delay: 0.8, color: '#f472b6' },
    { Icon: Star, x: '10%', y: '80%', size: 18, delay: 1.2, color: '#fb923c' },
    { Icon: Ticket, x: '85%', y: '35%', size: 20, delay: 2.0, color: '#a78bfa' },
  ],
  settings: [
    { Icon: Compass, x: '92%', y: '15%', size: 28, delay: 0, color: 'var(--primary)' },
    { Icon: Globe, x: '5%', y: '20%', size: 24, delay: 0.6, color: 'var(--accent)' },
    { Icon: Map, x: '90%', y: '55%', size: 22, delay: 1.2, color: '#fbbf24' },
    { Icon: Sparkles, x: '8%', y: '65%', size: 20, delay: 0.3, color: '#34d399' },
    { Icon: Star, x: '88%', y: '85%', size: 18, delay: 1.8, color: '#f472b6' },
  ],
  default: [
    { Icon: Globe, x: '5%', y: '20%', size: 28, delay: 0, color: 'var(--primary)' },
    { Icon: Compass, x: '92%', y: '30%', size: 24, delay: 0.6, color: 'var(--accent)' },
    { Icon: MapPin, x: '8%', y: '70%', size: 20, delay: 1.2, color: '#fbbf24' },
    { Icon: Star, x: '90%', y: '80%', size: 18, delay: 0.4, color: '#f472b6' },
  ],
};

const floatAnimation = (delay) => ({
  y: [0, -18, 0],
  rotate: [0, 8, -8, 0],
  transition: {
    y: { repeat: Infinity, duration: 4 + Math.random() * 2, ease: 'easeInOut', delay },
    rotate: { repeat: Infinity, duration: 6 + Math.random() * 3, ease: 'easeInOut', delay },
  },
});

const pulseAnimation = (delay) => ({
  scale: [1, 1.15, 1],
  opacity: [0.3, 0.55, 0.3],
  transition: {
    repeat: Infinity,
    duration: 3 + Math.random() * 2,
    ease: 'easeInOut',
    delay,
  },
});

const FloatingDecorations = ({ variant = 'default', className = '' }) => {
  const icons = ICON_SETS[variant] || ICON_SETS.default;

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none z-0 ${className}`}>
      {icons.map(({ Icon, x, y, size, delay, color }, i) => (
        <motion.div
          key={`deco-${variant}-${i}`}
          className="absolute"
          style={{ left: x, top: y }}
          animate={floatAnimation(delay)}
        >
          <motion.div animate={pulseAnimation(delay + 0.5)}>
            <Icon size={size} style={{ color }} strokeWidth={1.5} />
          </motion.div>
        </motion.div>
      ))}

      {/* Extra decorative circles/dots */}
      {[
        { left: '20%', top: '25%', w: 6, bg: 'var(--primary)', delay: 0.2 },
        { left: '75%', top: '40%', w: 4, bg: 'var(--accent)', delay: 0.8 },
        { left: '30%', top: '75%', w: 5, bg: '#fbbf24', delay: 1.4 },
        { left: '60%', top: '15%', w: 4, bg: '#34d399', delay: 1.0 },
        { left: '45%', top: '85%', w: 6, bg: '#a78bfa', delay: 0.5 },
      ].map((dot, i) => (
        <motion.div
          key={`dot-${i}`}
          className="absolute rounded-full"
          style={{
            left: dot.left,
            top: dot.top,
            width: dot.w,
            height: dot.w,
            backgroundColor: dot.bg,
          }}
          animate={pulseAnimation(dot.delay)}
        />
      ))}
    </div>
  );
};

export default FloatingDecorations;
