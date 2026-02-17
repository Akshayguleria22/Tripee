/**
 * Shared Framer Motion variants & transition presets.
 * Import from here instead of defining inline animation props.
 *
 * Usage:
 *   import { fadeUp, staggerContainer, btnScale } from '@/utils/motion';
 *   <motion.div {...fadeUp}> … </motion.div>
 *   <motion.div {...staggerContainer}> … </motion.div>
 */

/* ── Transition presets ─────────────────────────────────── */

export const springPoppy = { type: 'spring', stiffness: 300, damping: 25 };
export const springGentle = { type: 'spring', stiffness: 200, damping: 20 };
export const ease300 = { duration: 0.3, ease: 'easeOut' };
export const ease400 = { duration: 0.4, ease: 'easeOut' };
export const ease500 = { duration: 0.5, ease: 'easeOut' };
export const ease700 = { duration: 0.7, ease: 'easeOut' };

/* ── Entrance variants (spread directly onto <motion.*>) ─ */

/** Fade + slide up (y 30 → 0). Default `duration: 0.5`. */
export const fadeUp = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
  transition: ease500,
};

/** Smaller fade-up for cards / list items. */
export const fadeUpSmall = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: ease400,
};

/** Fade-up with exit (for AnimatePresence lists). */
export const fadeUpExit = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: ease400,
};

/** Slide in from left. */
export const slideLeft = {
  initial: { opacity: 0, x: -40 },
  animate: { opacity: 1, x: 0 },
  transition: ease700,
};

/** Pure opacity fade. */
export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: ease400,
};

/** Scale-in icon / badge (spring). */
export const scaleIn = {
  initial: { scale: 0 },
  animate: { scale: 1 },
  transition: { ...springGentle, delay: 0.1 },
};

/** Scale from 0.85 (hero image). */
export const scaleUpSoft = {
  initial: { opacity: 0, scale: 0.85 },
  animate: { opacity: 1, scale: 1 },
  transition: { ...ease700, delay: 0.3 },
};

/** Modal / overlay content. */
export const modalContent = {
  initial: { opacity: 0, scale: 0.9, y: 30 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.9, y: 30 },
  transition: springPoppy,
};

/** Dropdown popup. */
export const dropdown = {
  initial: { opacity: 0, y: -10, scale: 0.95 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -10, scale: 0.95 },
  transition: { duration: 0.15 },
};

/** Collapse / expand (accordion, mobile menu). */
export const collapse = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: ease300,
};

/* ── Page transition (used by PageTransition component) ── */

export const pageVariants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
};

/* ── Gesture presets ────────────────────────────────────── */

/** Standard button / CTA hover+tap scale. */
export const btnScale = {
  whileHover: { scale: 1.05 },
  whileTap: { scale: 0.95 },
};

/** Subtle button scale (for smaller or disabled-aware buttons). */
export const btnScaleSubtle = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.97 },
};

/** Card lift on hover. */
export const cardHover = {
  whileHover: { y: -6 },
};

/** Feature card lift on hover. */
export const cardHoverLift = {
  whileHover: { y: -8 },
};

/* ── Stagger container ──────────────────────────────────── */

/**
 * Wrap children that each have `variants` in a stagger container.
 * ```jsx
 * <motion.div {...staggerContainer}>
 *   {items.map(i => <motion.div key={i} variants={staggerItem} />)}
 * </motion.div>
 * ```
 */
export const staggerContainer = {
  initial: 'initial',
  animate: 'animate',
  variants: {
    initial: {},
    animate: { transition: { staggerChildren: 0.06 } },
  },
};

export const staggerItem = {
  variants: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
  },
};

/* ── Looping animations (hero decorations) ──────────────── */

export const floatLoop = {
  animate: { y: [0, -14, 0] },
  transition: { repeat: Infinity, duration: 5, ease: 'easeInOut' },
};

export const scrollBounce = {
  animate: { y: [0, 8, 0] },
  transition: { repeat: Infinity, duration: 1.5 },
};

/* ── Helper: delayed fade-up for stagger lists ──────────── */

/**
 * Returns spread-ready props with per-item delay.
 * @param {number} index - item index in list
 * @param {number} [perItem=0.04] - seconds between items
 */
export const fadeUpDelayed = (index, perItem = 0.04) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { ...ease400, delay: index * perItem },
});

/**
 * whileInView fade-up — useful for scroll-triggered sections.
 * @param {number} [delay=0]
 */
export const fadeUpInView = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { ...ease400, delay },
});
