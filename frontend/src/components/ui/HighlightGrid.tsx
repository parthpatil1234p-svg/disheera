import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../../lib/utils";

export interface HighlightItem {
  label: string;
  sublabel?: string;
  logoSrc?: string;
  color?: string;
  onClick?: () => void;
}

export interface HighlightGridProps {
  rows: HighlightItem[][];
  colors?: string[];
  transitionDuration?: number;
  highlightFirst?: boolean;
  className?: string;
}

const DEFAULT_COLORS = [
  "#2563EB",
  "#0EA5E9",
  "#10B981",
  "#6366F1",
  "#D97706",
  "#0284C7",
  "#059669",
  "#1D4ED8",
];

/**
 * Light-Theme VengeanceUI HighlightGrid with real Disheera tech-logo SVG support.
 * Glides a crisp accent highlight behind hovered skill tiles while maintaining `#FFFFFF` surfaces and `#E2E8F0` grid hairlines.
 */
export function HighlightGrid({
  rows,
  colors = DEFAULT_COLORS,
  transitionDuration = 240,
  highlightFirst = true,
  className,
}: HighlightGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const activeRef = useRef<{ gi: number; color: string } | null>(null);
  const [active, setActive] = useState<number | null>(highlightFirst ? 0 : null);

  const gridRows = useMemo(() => {
    let gi = 0;
    return rows.map((row) =>
      row.map((item) => {
        const idx = gi++;
        return {
          ...item,
          color: item.color ?? colors[idx % colors.length],
          gi: idx,
        };
      })
    );
  }, [rows, colors]);

  const moveTo = useCallback((gi: number, color: string) => {
    const grid = gridRef.current;
    const highlight = highlightRef.current;
    const el = cellRefs.current.get(gi);
    if (!grid || !highlight || !el) return;

    const rect = el.getBoundingClientRect();
    const crect = grid.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    highlight.style.opacity = "1";
    highlight.style.transform = `translate(${rect.left - crect.left}px, ${rect.top - crect.top}px)`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
    highlight.style.backgroundColor = color;
    activeRef.current = { gi, color };
  }, []);

  useEffect(() => {
    let rafId = requestAnimationFrame(() => {
      if (activeRef.current) {
        moveTo(activeRef.current.gi, activeRef.current.color);
      } else if (highlightFirst && gridRows[0]?.[0]) {
        const first = gridRows[0][0];
        const h = highlightRef.current;
        if (h) {
          h.style.transitionDuration = "0s";
          moveTo(first.gi, first.color);
          requestAnimationFrame(() => {
            if (h) h.style.transitionDuration = `${transitionDuration}ms`;
          });
        }
      }
    });

    const onResize = () => {
      if (activeRef.current) moveTo(activeRef.current.gi, activeRef.current.color);
    };

    const grid = gridRef.current;
    const ro = grid ? new ResizeObserver(onResize) : null;
    if (grid && ro) ro.observe(grid);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [gridRows, highlightFirst, moveTo, transitionDuration]);

  return (
    <div className={cn("w-full overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF]", className)}>
      <div ref={gridRef} className="relative flex w-full flex-col">
        <div
          ref={highlightRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-0 opacity-0"
          style={{
            backgroundImage:
              "radial-gradient(120% 120% at 50% 0%, rgba(255,255,255,0.22), rgba(255,255,255,0) 58%)",
            transitionProperty: "transform, width, height, background-color, opacity",
            transitionDuration: `${transitionDuration}ms`,
            transitionTimingFunction: "ease",
          }}
        />
        {gridRows.map((row, r) => (
          <div
            key={r}
            className={cn(
              "grid grid-cols-2 sm:grid-cols-4 lg:grid-flow-col lg:auto-cols-fr",
              r < gridRows.length - 1 && "border-b border-[#E2E8F0]"
            )}
          >
            {row.map((cell, c) => {
              const isActive = active === cell.gi;
              return (
                <button
                  key={cell.gi}
                  type="button"
                  ref={(el) => {
                    if (el) cellRefs.current.set(cell.gi, el);
                    else cellRefs.current.delete(cell.gi);
                  }}
                  onMouseEnter={() => {
                    setActive(cell.gi);
                    moveTo(cell.gi, cell.color);
                  }}
                  onFocus={() => {
                    setActive(cell.gi);
                    moveTo(cell.gi, cell.color);
                  }}
                  onClick={cell.onClick}
                  className={cn(
                    "relative z-[2] flex min-h-[84px] flex-col items-center justify-center gap-1.5 px-3 py-3 text-center transition-colors cursor-pointer",
                    c < row.length - 1 && "border-r border-[#E2E8F0]/80"
                  )}
                >
                  {cell.logoSrc && (
                    <img
                      src={cell.logoSrc}
                      alt={cell.label}
                      className={cn(
                        "h-6 w-6 object-contain transition-transform duration-200",
                        isActive ? "scale-110 rounded bg-white p-0.5" : ""
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "font-mono text-xs font-semibold uppercase tracking-wide transition-colors duration-200",
                      isActive ? "text-white" : "text-[#0F172A]"
                    )}
                  >
                    {cell.label}
                  </span>
                  {cell.sublabel && (
                    <span
                      className={cn(
                        "text-[11px] transition-colors duration-200",
                        isActive ? "text-white/90" : "text-[#475569]"
                      )}
                    >
                      {cell.sublabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default HighlightGrid;
