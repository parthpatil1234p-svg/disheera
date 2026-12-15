import React from 'react';
import { motion, type Transition } from 'framer-motion';
import { cn } from '@/lib/utils';

type TransitionPanelProps = {
  children: React.ReactNode[];
  className?: string;
  transition?: Transition;
  activeIndex: number;
};

/**
 * TransitionPanel (21st.dev @ibelick/transition-panel) tuned for snappy Light-Theme tab & step switching.
 */
export function TransitionPanel({
  children,
  className,
  transition = { duration: 0.15, ease: 'easeOut' },
  activeIndex,
}: TransitionPanelProps) {
  return (
    <div className={cn('relative', className)}>
      <motion.div
        key={activeIndex}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
      >
        {children[activeIndex]}
      </motion.div>
    </div>
  );
}

export default TransitionPanel;
