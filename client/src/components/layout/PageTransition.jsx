import { motion } from 'framer-motion';
import { pageVariants } from '../../utils/motion';

export default function PageTransition({ children, className = '' }) {
  return (
    <motion.main
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className={`pt-6 pb-12 min-h-screen ${className}`}
    >
      {children}
    </motion.main>
  );
}
