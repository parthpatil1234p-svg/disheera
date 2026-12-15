import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';

/**
 * AnimatedNumber (VengeanceUI animated-number) adapted cleanly for Disheera Light Theme.
 */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const prevRef = useRef(value);
  useEffect(() => {
    prevRef.current = value;
  }, [value]);

  const direction = value >= prevRef.current ? 1 : -1;

  return (
    <span className={cn('inline-flex items-center overflow-hidden tabular-nums', className)}>
      {value
        .toString()
        .split('')
        .map((char, idx) => (
          <AnimatePresence mode="popLayout" key={`${idx}-${char}`}>
            <motion.span
              key={char}
              initial={{ y: direction * -12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: direction * 12, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="inline-block"
            >
              {char}
            </motion.span>
          </AnimatePresence>
        ))}
    </span>
  );
}

export default AnimatedNumber;
