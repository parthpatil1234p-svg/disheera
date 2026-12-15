import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { useOutsideClick } from '@/hooks/use-outside-click';

export interface BentoItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  tag: string;
  icon: React.ReactNode;
  route: string;
  content: React.ReactNode;
  span?: 'wide' | 'standard';
}

interface ExpandableBentoGridProps {
  items: BentoItem[];
  onNavigate: (route: string) => void;
}

export default function ExpandableBentoGrid({ items, onNavigate }: ExpandableBentoGridProps) {
  const [active, setActive] = useState<BentoItem | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    if (active) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active]);

  useOutsideClick(ref, () => setActive(null));

  return (
    <>
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#0F172A]/25 backdrop-blur-[2px] z-[990]"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {active && (
          <div
            className="fixed inset-0 z-[995] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={active.title}
          >
            <motion.div
              layoutId={`bento-card-${active.id}-${id}`}
              ref={ref}
              className="w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_20px_45px_-12px_rgba(15,23,42,0.12)] overflow-hidden"
            >
              <div className="flex items-start justify-between gap-4 p-5 bg-[#EFF6FF] border-b border-[#E2E8F0]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    {active.icon}
                  </div>
                  <div>
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                      {active.tag}
                    </div>
                    <h3 className="font-heading text-lg font-bold text-[#0F172A] m-0">
                      {active.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  aria-label="Close detail card"
                  className="w-10 h-10 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-[#334155] leading-relaxed m-0">{active.description}</p>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-sm text-[#334155]">
                  {active.content}
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActive(null)}
                    className="min-h-[44px] px-4 rounded-[10px] border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dest = active.route;
                      setActive(null);
                      onNavigate(dest);
                    }}
                    className="min-h-[44px] px-4 rounded-[10px] bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] inline-flex items-center gap-2 cursor-pointer"
                  >
                    Open Module <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {items.map((item) => (
          <motion.button
            type="button"
            layoutId={`bento-card-${item.id}-${id}`}
            key={item.id}
            onClick={() => setActive(item)}
            className={`text-left rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#93C5FD] p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)] ${
              item.span === 'wide' ? 'md:col-span-7' : 'md:col-span-5'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                {item.tag}
              </span>
            </div>
            <div>
              <h3 className="font-heading text-lg font-bold text-[#0F172A] mb-1">{item.title}</h3>
              <p className="text-sm text-[#475569] m-0 leading-relaxed">{item.subtitle}</p>
            </div>
            <div className="text-xs font-semibold text-[#2563EB] inline-flex items-center gap-1.5">
              Inspect Architecture <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </motion.button>
        ))}
      </div>
    </>
  );
}
