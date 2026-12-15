import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  kicker?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  kicker,
  size = 'lg',
  children,
  footer,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    const frame = requestAnimationFrame(() => closeBtnRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const widthCls =
    size === 'xl'
      ? 'max-w-4xl'
      : size === 'md'
        ? 'max-w-lg'
        : 'max-w-2xl';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F172A]/25 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className={cn(
              'relative z-10 w-full max-h-[90vh] flex flex-col rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_20px_45px_-12px_rgba(15,23,42,0.12)] overflow-hidden',
              widthCls,
            )}
          >
            <div className="flex items-start justify-between gap-4 px-5 py-4 bg-white border-b border-[#E2E8F0]">
              <div className="min-w-0">
                {kicker && (
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] mb-0.5">
                    {kicker}
                  </div>
                )}
                <h2 className="font-heading text-lg font-bold text-[#0F172A] leading-snug m-0">
                  {title}
                </h2>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="shrink-0 w-10 h-10 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 text-sm text-[#334155]">
              {children}
            </div>
            {footer && (
              <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-end gap-2.5">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ModalSheet;
