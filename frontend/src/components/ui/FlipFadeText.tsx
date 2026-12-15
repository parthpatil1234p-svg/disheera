import { useCallback, useEffect, useMemo, useState, memo } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { cn } from "../../lib/utils";

interface FlipFadeTextProps {
  words?: string[];
  interval?: number;
  className?: string;
  textClassName?: string;
}

const defaultWords = [
  "CAREER ROADMAPS",
  "VERIFIED CODE",
  "SKILL PASSPORTS",
  "TPO COHORT IQ",
  "AI MOCK INTERVIEWS",
];

const Letter = memo(function Letter({
  char,
  reduced,
}: {
  char: string;
  reduced: boolean;
}) {
  if (reduced) {
    return <span className="inline-block">{char === " " ? "\u00A0" : char}</span>;
  }
  return (
    <motion.span
      style={{ transformStyle: "preserve-3d" }}
      variants={{
        initial: { rotateX: 85, y: 12, opacity: 0 },
        animate: {
          rotateX: 0,
          y: 0,
          opacity: 1,
          transition: { duration: 0.45, ease: [0.2, 0.65, 0.3, 0.9] },
        },
        exit: {
          rotateX: -85,
          y: -12,
          opacity: 0,
          transition: { duration: 0.3, ease: "easeIn" },
        },
      }}
      className="inline-block"
    >
      {char === " " ? "\u00A0" : char}
    </motion.span>
  );
});

export function FlipFadeText({
  words = defaultWords,
  interval = 2600,
  className,
  textClassName,
}: FlipFadeTextProps) {
  const [index, setIndex] = useState(0);
  const reduced = Boolean(useReducedMotion());

  const updateIndex = useCallback(() => {
    setIndex((prev) => (prev + 1) % words.length);
  }, [words.length]);

  useEffect(() => {
    if (reduced || words.length <= 1) return;
    const timer = setInterval(updateIndex, interval);
    return () => clearInterval(timer);
  }, [updateIndex, interval, reduced, words.length]);

  const currentWord = useMemo(() => words[index], [words, index]);

  return (
    <span className={cn("inline-flex items-center", className)} style={{ perspective: "900px" }}>
      <AnimatePresence mode="wait">
        <motion.span
          key={currentWord}
          initial="initial"
          animate="animate"
          exit="exit"
          variants={{
            initial: { opacity: 1 },
            animate: { opacity: 1, transition: { staggerChildren: 0.03 } },
            exit: { opacity: 1, transition: { staggerChildren: 0.02 } },
          }}
          className={cn(
            "inline-flex flex-wrap items-center font-heading font-bold tracking-tight text-[#2563EB]",
            textClassName
          )}
        >
          {currentWord.split("").map((char, i) => (
            <Letter key={`${currentWord}-${i}`} char={char} reduced={reduced} />
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export default FlipFadeText;
