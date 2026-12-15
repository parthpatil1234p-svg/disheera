import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { cn } from "../../lib/utils";

export interface TestimonialItem {
  id: string | number;
  title: string;
  role: string;
  institution: string;
  description: string;
  metricBadge: string;
  avatarInitials: string;
  accentBg: string;
  logoSrc?: string;
}

interface TestimonialsCardProps {
  items: TestimonialItem[];
  className?: string;
  autoPlay?: boolean;
  autoPlayInterval?: number;
}

/**
 * Light-Theme VengeanceUI TestimonialsCard stack.
 * Uses clean card geometry, crisp `#E2E8F0` borders, and institutional metric badges (zero dark/broken stock images).
 */
export function TestimonialsCard({
  items,
  className,
  autoPlay = false,
  autoPlayInterval = 4200,
}: TestimonialsCardProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  React.useEffect(() => {
    if (!autoPlay || items.length <= 1) return;
    const interval = setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, autoPlayInterval);
    return () => clearInterval(interval);
  }, [autoPlay, autoPlayInterval, items.length]);

  const rotations = useMemo(() => [2, -2, -3, 3], []);

  if (!items || items.length === 0) return null;
  const activeItem = items[activeIndex];

  return (
    <div className={cn("w-full", className)}>
      <div
        className="grid grid-cols-1 items-center gap-8 md:grid-cols-[320px_1fr]"
        style={{ perspective: "1200px" }}
      >
        <div className="relative mx-auto h-[230px] w-full max-w-[320px]">
          <AnimatePresence custom={direction}>
            {items.map((item, index) => {
              const isActive = index === activeIndex;
              const offset = index - activeIndex;
              if (Math.abs(offset) > 2 && !isActive) return null;
              return (
                <motion.div
                  key={item.id}
                  className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[0_12px_22px_-8px_rgba(15,23,42,0.1)]"
                  initial={{
                    x: offset * 12,
                    y: Math.abs(offset) * 6,
                    scale: 0.92 - Math.abs(offset) * 0.03,
                    rotateZ: rotations[index % 4],
                    opacity: isActive ? 1 : 0.6,
                    zIndex: 10 - Math.abs(offset),
                  }}
                  animate={
                    isActive
                      ? {
                          x: 0,
                          y: 0,
                          scale: 1,
                          rotateZ: 0,
                          opacity: 1,
                          zIndex: 30,
                        }
                      : {
                          x: offset * 14,
                          y: Math.abs(offset) * 8,
                          scale: 0.92 - Math.abs(offset) * 0.03,
                          rotateZ: rotations[index % 4],
                          opacity: 0.55,
                          zIndex: 10 - Math.abs(offset),
                        }
                  }
                  exit={{ opacity: 0, x: direction === 1 ? -120 : 120, scale: 0.85 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-xl font-heading text-sm font-bold text-white",
                          item.accentBg
                        )}
                      >
                        {item.avatarInitials}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">{item.title}</p>
                        <p className="text-xs text-[#475569]">{item.role}</p>
                      </div>
                    </div>
                    {item.logoSrc && (
                      <img src={item.logoSrc} alt="" className="h-6 w-6 object-contain" />
                    )}
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                      Verified Outcome
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#2563EB]">{item.metricBadge}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#475569]">
                    <span className="truncate font-medium">{item.institution}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#047857]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <div className="flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              {activeItem.institution}
            </span>
            <span className="font-mono text-xs font-semibold text-[#475569]">
              0{activeIndex + 1} / 0{items.length}
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeItem.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <blockquote className="text-lg font-medium leading-relaxed text-[#0F172A]">
                "{activeItem.description}"
              </blockquote>
              <p className="mt-3 text-sm font-semibold text-[#334155]">
                {activeItem.title} · <span className="font-normal text-[#475569]">{activeItem.role}</span>
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => {
                setDirection(-1);
                setActiveIndex((p) => Math.max(0, p - 1));
              }}
              aria-label="Previous story"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#334155] transition cursor-pointer",
                activeIndex === 0 ? "opacity-40 cursor-not-allowed" : "hover:bg-[#F1F5F9]"
              )}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeIndex === items.length - 1}
              onClick={() => {
                setDirection(1);
                setActiveIndex((p) => Math.min(items.length - 1, p + 1));
              }}
              aria-label="Next story"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#334155] transition cursor-pointer",
                activeIndex === items.length - 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-[#F1F5F9]"
              )}
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestimonialsCard;
