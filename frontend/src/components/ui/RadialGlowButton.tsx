import React from "react";
import { cn } from "../../lib/utils";

export interface RadialGlowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children?: React.ReactNode;
}

/**
 * Light-Theme adapted VengeanceUI RadialGlowButton.
 * Uses Royal Blue -> Azure -> Sky radial shimmer (strictly Light-Theme EduTech compliant, zero pitch-black fills).
 */
export function RadialGlowButton({
  children = "Start Assessment",
  className,
  type = "button",
  ...props
}: RadialGlowButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full px-6 py-3 text-sm font-semibold text-white transition-all duration-300",
        "bg-[radial-gradient(125%_140%_at_35%_120%,#0EA5E9_0%,#2563EB_52%,#1D4ED8_100%)]",
        "hover:bg-[radial-gradient(125%_140%_at_70%_20%,#38BDF8_0%,#2563EB_48%,#1E40AF_100%)]",
        "shadow-[0_4px_14px_rgba(37,99,235,0.28)] hover:-translate-y-0.5 active:translate-y-0",
        "border border-[#1D4ED8]/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

export default RadialGlowButton;
