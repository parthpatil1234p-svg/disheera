import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FaqItem {
  question: string;
  answer: React.ReactNode;
}

export interface FaqAccordionProps {
  items: FaqItem[];
  className?: string;
}

export function FaqAccordion({ items, className }: FaqAccordionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(0);

  return (
    <div className={cn('w-full rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden', className)}>
      <ul className="divide-y divide-[#E2E8F0] list-none m-0 p-0">
        {items.map((item, index) => {
          const isActive = activeIndex === index;
          return (
            <li key={item.question}>
              <button
                type="button"
                onClick={() => setActiveIndex(isActive ? null : index)}
                aria-expanded={isActive}
                className={cn(
                  'w-full min-h-[56px] px-5 py-4 flex items-center justify-between gap-4 text-left border-l-4 transition-colors cursor-pointer',
                  isActive
                    ? 'border-l-[#2563EB] bg-[#EFF6FF]/60 text-[#0F172A] font-semibold'
                    : 'border-l-transparent bg-white text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] font-medium',
                )}
              >
                <span className="text-sm sm:text-base leading-snug">{item.question}</span>
                <ChevronDown
                  className={cn(
                    'w-5 h-5 shrink-0 text-[#475569] transition-transform duration-200',
                    isActive && 'rotate-180 text-[#2563EB]',
                  )}
                  aria-hidden="true"
                />
              </button>
              <div
                className={cn(
                  'grid transition-all duration-200 border-l-4',
                  isActive
                    ? 'grid-rows-[1fr] border-l-[#2563EB] bg-[#F8FAFC]'
                    : 'grid-rows-[0fr] border-l-transparent',
                )}
              >
                <div className="overflow-hidden">
                  <div className="px-5 py-4 text-sm text-[#475569] leading-relaxed">
                    {item.answer}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default FaqAccordion;
