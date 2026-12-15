import React from "react";
import { cn } from "../../lib/utils";

interface AnimatedRaysProps {
  className?: string;
  children?: React.ReactNode;
}

/**
 * Light-Theme adapted VengeanceUI AnimatedRays backdrop.
 * Renders subtle Royal Blue / Sky / Emerald light beams over `#F8FAFC` without dark inversion.
 */
export function AnimatedRays({ className = "", children }: AnimatedRaysProps) {
  const stripes = `repeating-linear-gradient(
    105deg,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(255, 255, 255, 0.92) 8%,
    transparent 12%,
    transparent 15%,
    rgba(255, 255, 255, 0.92) 19%
  )`;

  const spectrum = `repeating-linear-gradient(
    105deg,
    rgba(37, 99, 235, 0.14) 10%,
    rgba(14, 165, 233, 0.14) 17%,
    rgba(16, 185, 129, 0.11) 24%,
    rgba(99, 102, 241, 0.12) 31%,
    rgba(37, 99, 235, 0.14) 38%
  )`;

  return (
    <div className={cn("relative w-full overflow-hidden bg-[#F8FAFC]", className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `${stripes}, ${spectrum}`,
          backgroundSize: "260% 100%, 200% 100%",
          backgroundPosition: "50% 50%, 50% 50%",
          filter: "blur(8px)",
          maskImage: "radial-gradient(ellipse 85% 75% at 75% 10%, black 30%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse 85% 75% at 75% 10%, black 30%, transparent 80%)",
        }}
      >
        <div
          className="animate-aurora-bg absolute inset-0 opacity-80"
          style={{
            backgroundImage: `${stripes}, ${spectrum}`,
            backgroundSize: "200% 100%, 150% 100%",
          }}
        />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export default AnimatedRays;
