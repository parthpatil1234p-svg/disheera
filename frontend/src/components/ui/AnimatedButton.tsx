import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface AnimatedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'outline';
}

export const AnimatedButton: React.FC<AnimatedButtonProps> = ({
  children,
  className = '',
  variant = 'primary',
  type = 'button',
  ...rest
}) => {
  const isPrimary = variant === 'primary';

  return (
    <motion.button
      type={type}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={cn(
        'group relative inline-flex min-h-[44px] items-center justify-center gap-2 overflow-hidden rounded-[10px] px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50',
        isPrimary
          ? 'bg-[#2563EB] text-white border border-[#2563EB] hover:bg-[#1D4ED8]'
          : 'bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F8FAFC]',
        className,
      )}
      {...(rest as any)}
    >
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
      {isPrimary && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.22) 50%, transparent 70%)',
            backgroundSize: '200% 100%',
          }}
          initial={{ backgroundPosition: '200% 0' }}
          animate={{ backgroundPosition: ['200% 0', '-200% 0'] }}
          transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 2.2, ease: 'linear' }}
        />
      )}
    </motion.button>
  );
};

export default AnimatedButton;
