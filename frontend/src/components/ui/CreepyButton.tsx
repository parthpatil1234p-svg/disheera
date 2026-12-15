import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface CreepyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
  coverClassName?: string;
}

export const CreepyButton: React.FC<CreepyButtonProps> = ({
  children,
  className,
  coverClassName,
  onClick,
  type = 'button',
  ...props
}) => {
  const eyesRef = useRef<HTMLSpanElement>(null);
  const [eyeCoords, setEyeCoords] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const updateEyes = (e: React.MouseEvent | React.TouchEvent) => {
    const userEvent =
      'touches' in e ? (e as React.TouchEvent).touches[0] : (e as React.MouseEvent);
    if (!eyesRef.current || !userEvent) return;
    const eyesRect = eyesRef.current.getBoundingClientRect();
    const cx = eyesRect.left + eyesRect.width / 2;
    const cy = eyesRect.top + eyesRect.height / 2;
    const dx = userEvent.clientX - cx;
    const dy = userEvent.clientY - cy;
    const angle = Math.atan2(-dy, dx) + Math.PI / 2;
    const distance = Math.hypot(dx, dy);
    const x = (Math.sin(angle) * Math.min(distance, 180)) / 180;
    const y = (Math.cos(angle) * Math.min(distance, 75)) / 75;
    setEyeCoords({ x, y });
  };

  const resetEyes = () => {
    setEyeCoords({ x: 0, y: 0 });
    setIsHovered(false);
  };

  const pupilStyle: React.CSSProperties = {
    transform: `translate(calc(-50% + ${eyeCoords.x * 50}%), calc(-50% + ${eyeCoords.y * 50}%))`,
  };

  return (
    <button
      type={type}
      className={cn(
        'relative min-h-[44px] min-w-[11em] rounded-[10px] bg-[#1E3A8A] border border-[#1E40AF] cursor-pointer outline-none select-none group',
        className,
      )}
      onClick={onClick}
      onMouseMove={(e) => {
        updateEyes(e);
        setIsHovered(true);
      }}
      onTouchMove={updateEyes}
      onMouseLeave={resetEyes}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      {...props}
    >
      <span
        ref={eyesRef}
        aria-hidden="true"
        className="absolute flex items-center gap-[5px] right-3 bottom-2 h-3 z-0 pointer-events-none"
      >
        {[0, 1].map((idx) => (
          <motion.span
            key={idx}
            className="relative w-3 bg-white rounded-full overflow-hidden border border-[#BFDBFE]"
            animate={{ height: ['12px', '12px', '1px', '12px'] }}
            transition={{
              duration: 3.4,
              times: [0, 0.92, 0.96, 1],
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            <span
              className="absolute top-1/2 left-1/2 w-1.5 h-1.5 bg-[#0F172A] rounded-full transition-transform duration-75 ease-out"
              style={pupilStyle}
            />
          </motion.span>
        ))}
      </span>

      <motion.span
        className={cn(
          'absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[#2563EB] text-white font-semibold text-sm px-6 py-2.5 border border-[#1D4ED8] origin-[1.25em_50%]',
          coverClassName,
        )}
        animate={{ rotate: isHovered ? -10 : 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      >
        {children}
      </motion.span>

      <span className="block opacity-0 px-6 py-2.5 font-semibold text-sm whitespace-nowrap">
        {children}
      </span>
    </button>
  );
};

export default CreepyButton;
