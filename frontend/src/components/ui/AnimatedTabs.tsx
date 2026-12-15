import { type ReactNode, useCallback, useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface AnimatedTabItem {
  id: string;
  label: string;
  icon?: ReactNode;
}

export interface AnimatedTabsProps {
  activeTab?: string;
  className?: string;
  defaultTab?: string;
  layoutId?: string;
  onChange?: (tabId: string) => void;
  tabs: AnimatedTabItem[];
  variant?: 'underline' | 'pill' | 'segment';
}

const SPRING = {
  bounce: 0.05,
  duration: 0.25,
  type: 'spring' as const,
};

/**
 * AnimatedTabs (21st.dev @educalvolpz/animated-tabs) tailored for Disheera Light Theme.
 * Keyboard navigable (ArrowLeft/ArrowRight/Home/End) with sliding indicator & reduced-motion support.
 */
export function AnimatedTabs({
  tabs,
  activeTab: controlledActiveTab,
  defaultTab,
  onChange,
  variant = 'pill',
  layoutId: customLayoutId,
  className,
}: AnimatedTabsProps) {
  const shouldReduceMotion = useReducedMotion();
  const generatedId = useId();
  const layoutId = customLayoutId ?? `animated-tabs-${generatedId}`;

  const [internalActiveTab, setInternalActiveTab] = useState(
    defaultTab ?? tabs[0]?.id ?? '',
  );

  const isControlled = controlledActiveTab !== undefined;
  const activeTab = isControlled ? controlledActiveTab : internalActiveTab;

  const handleTabChange = useCallback(
    (tabId: string) => {
      if (!isControlled) {
        setInternalActiveTab(tabId);
      }
      onChange?.(tabId);
    },
    [isControlled, onChange],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent, currentIndex: number) => {
      let newIndex = currentIndex;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        newIndex = (currentIndex + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        newIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        event.preventDefault();
        newIndex = 0;
      } else if (event.key === 'End') {
        event.preventDefault();
        newIndex = tabs.length - 1;
      } else {
        return;
      }

      const newTab = tabs[newIndex];
      if (newTab) {
        handleTabChange(newTab.id);
        document.getElementById(`${layoutId}-tab-${newTab.id}`)?.focus();
      }
    },
    [tabs, handleTabChange, layoutId],
  );

  return (
    <div
      aria-label="Tabs"
      role="tablist"
      className={cn(
        'relative inline-flex flex-wrap',
        variant === 'underline' && 'gap-1 border-b border-[#E2E8F0]',
        variant === 'pill' && 'gap-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] p-1',
        variant === 'segment' && 'gap-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-1',
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            id={`${layoutId}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => handleTabChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              'relative z-10 flex cursor-pointer items-center justify-center gap-2 px-3.5 min-h-[38px] text-xs font-semibold transition-colors',
              variant === 'underline'
                ? isActive
                  ? 'rounded-t-lg text-[#2563EB]'
                  : 'rounded-t-lg text-[#475569] hover:text-[#0F172A]'
                : variant === 'pill'
                  ? isActive
                    ? 'rounded-lg text-white'
                    : 'rounded-lg text-[#475569] hover:text-[#0F172A]'
                  : isActive
                    ? 'flex-1 rounded-lg text-[#2563EB]'
                    : 'flex-1 rounded-lg text-[#475569] hover:text-[#0F172A]',
            )}
          >
            {isActive && (
              <motion.span
                layout
                layoutId={layoutId}
                style={{ originY: '0px' }}
                transition={shouldReduceMotion ? { duration: 0 } : SPRING}
                className={cn(
                  'absolute',
                  variant === 'underline' && 'right-0 -bottom-px left-0 h-0.5 bg-[#2563EB]',
                  variant === 'pill' && 'inset-0 rounded-lg bg-[#2563EB] shadow-xs',
                  variant === 'segment' && 'inset-0 rounded-lg bg-white border border-[#E2E8F0] shadow-xs',
                )}
              />
            )}
            {tab.icon ? <span className="relative z-10">{tab.icon}</span> : null}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default AnimatedTabs;
