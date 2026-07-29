import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";

/**
 * Animates a number from 0 up to `target` once the attached ref
 * scrolls into view. Returns { ref, value } — attach ref to the
 * element you want to trigger on, read value for the display.
 */
export function useCountUp(target, { duration = 1.1, decimals = 0 } = {}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;

    const numericTarget = Number(target) || 0;
    const start = performance.now();
    let raf;

    function tick(now) {
      const progress = Math.min(1, (now - start) / (duration * 1000));
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(numericTarget * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, target, duration]);

  return { ref, value: Number(value.toFixed(decimals)) };
}
