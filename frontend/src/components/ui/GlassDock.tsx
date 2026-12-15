import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "../../lib/utils";

export interface DockItem {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  onClick?: () => void;
}

export interface GlassDockProps {
  items: DockItem[];
  className?: string;
}

/**
 * Light-Theme VengeanceUI GlassDock.
 * Pure Framer Motion floating dock for instant Student / TPO / Recruiter / Admin portal switching.
 */
export function GlassDock({ items, className }: GlassDockProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div
      className={cn(
        "relative inline-flex items-center gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white/95 px-2.5 py-2 backdrop-blur-md",
        "shadow-[0_12px_22px_-6px_rgba(15,23,42,0.1)]",
        className
      )}
      onMouseLeave={() => setHoveredIndex(null)}
    >
      {items.map((el, index) => {
        const Icon = el.icon;
        const isHovered = hoveredIndex === index;
        return (
          <div key={el.title} className="relative">
            <AnimatePresence>
              {isHovered && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.95 }}
                  animate={{ opacity: 1, y: -38, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.95 }}
                  transition={{ duration: 0.16 }}
                  className="pointer-events-none absolute left-1/2 top-0 z-30 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm"
                >
                  {el.title}
                </motion.div>
              )}
            </AnimatePresence>
            <motion.button
              type="button"
              onClick={el.onClick}
              onMouseEnter={() => setHoveredIndex(index)}
              whileHover={{ scale: 1.12, y: -2 }}
              whileTap={{ scale: 0.95 }}
              aria-label={el.title}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer",
                el.active
                  ? "bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]"
                  : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
            </motion.button>
          </div>
        );
      })}
    </div>
  );
}

export default GlassDock;
