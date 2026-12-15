import React from "react";
import { cn } from "../../lib/utils";

export interface GlowBorderCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  animationDuration?: number;
  gradientColors?: string[];
  borderRadius?: string;
  colorPreset?: "ocean" | "emerald" | "indigo" | "amber";
  paused?: boolean;
}

const presets: Record<string, string[]> = {
  ocean: ["#2563EB", "#3B82F6", "#0EA5E9", "#10B981", "#BFDBFE", "#2563EB"],
  emerald: ["#059669", "#10B981", "#0EA5E9", "#3B82F6", "#A7F3D0", "#059669"],
  indigo: ["#4F46E5", "#2563EB", "#0EA5E9", "#6366F1", "#C7D2FE", "#4F46E5"],
  amber: ["#D97706", "#F59E0B", "#2563EB", "#10B981", "#FDE68A", "#D97706"],
};

/**
 * Light-Theme adapted VengeanceUI GlowBorderCard.
 * Crisp animated rotating conic border hairline framing a clean `#FFFFFF` surface.
 */
export const GlowBorderCard = React.forwardRef<HTMLDivElement, GlowBorderCardProps>(
  (
    {
      children,
      className,
      animationDuration = 6,
      gradientColors,
      borderRadius = "1.25rem",
      colorPreset = "ocean",
      paused = false,
      style,
      ...props
    },
    ref
  ) => {
    const colors = gradientColors || presets[colorPreset] || presets.ocean;
    const colorVars: Record<string, string> = {};
    for (let i = 0; i < 6; i++) {
      colorVars[`--glow-color-${i + 1}`] = colors[i % colors.length];
    }

    return (
      <div
        ref={ref}
        className={cn("relative p-[1.5px] shadow-[0_8px_20px_-6px_rgba(15,23,42,0.08)]", className)}
        style={{
          borderRadius,
          "--glow-animation-duration": `${animationDuration}s`,
          ...colorVars,
          ...style,
        } as React.CSSProperties}
        {...props}
      >
        <div
          aria-hidden="true"
          className={cn(
            "glow-conic pointer-events-none absolute inset-0 rounded-[inherit] opacity-80",
            paused && "[animation-play-state:paused]"
          )}
        />
        <div
          className="relative z-10 h-full w-full bg-[#FFFFFF] border border-[#E2E8F0]/60"
          style={{ borderRadius: `calc(${borderRadius} - 1.5px)` }}
        >
          {children}
        </div>
      </div>
    );
  }
);

GlowBorderCard.displayName = "GlowBorderCard";

export default GlowBorderCard;
