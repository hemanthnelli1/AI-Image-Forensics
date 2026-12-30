// Local adaptations of the components listed in SOURCES.md.
import { useEffect, useRef } from "react";
import {
  motion,
  stagger,
  useAnimate,
  useInView,
  useReducedMotion,
  useSpring,
} from "framer-motion";

export function TextGenerateEffect({ words }) {
  const [scope, animate] = useAnimate();
  const visible = useInView(scope, { once: true }),
    reduced = useReducedMotion();
  useEffect(() => {
    if (!visible || reduced) return;
    const controls = animate(
      ".bp-word",
      { opacity: 1, filter: "blur(0px)", y: 0 },
      {
        duration: 0.55,
        delay: stagger(Math.min(0.09, 0.65 / words.split(" ").length)),
      },
    );
    return () => controls.stop();
  }, [words, visible, reduced, animate]);
  return (
    <span ref={scope}>
      {words.split(" ").map((word, i) => (
        <span key={i}>
          <motion.span
            className="bp-word"
            style={{ display: "inline-block" }}
            initial={
              reduced ? false : { opacity: 0, filter: "blur(7px)", y: 10 }
            }
          >
            {word}
          </motion.span>
          {i < words.split(" ").length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

export function BorderBeam() {
  const ref = useRef(null),
    live = useInView(ref),
    reduced = useReducedMotion();
  return (
    <div ref={ref} aria-hidden className="bp-border">
      {live && !reduced && (
        <motion.i
          style={{ offsetPath: "rect(0 auto auto 0 round 16px)" }}
          initial={{ offsetDistance: "0%" }}
          animate={{ offsetDistance: "100%" }}
          transition={{ repeat: Infinity, ease: "linear", duration: 8 }}
        />
      )}
    </div>
  );
}

export function Magnet({ children, onClick }) {
  const settings = { stiffness: 170, damping: 16, mass: 1 };
  const x = useSpring(0, settings),
    y = useSpring(0, settings),
    reduced = useReducedMotion();
  function move(e) {
    if (reduced || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const length = Math.max(9, Math.hypot(dx, dy) / 7);
    x.set(dx / length);
    y.set(dy / length);
  }
  return (
    <button
      className="bp-magnet"
      onClick={onClick}
      onPointerMove={move}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <motion.span style={{ x, y }}>{children}</motion.span>
    </button>
  );
}

export function AnimatedList({ items }) {
  const reduced = useReducedMotion();
  return (
    <ul>
      {items.map((text, i) => (
        <motion.li
          key={text}
          initial={reduced ? false : { opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.12 }}
        >
          {text}
        </motion.li>
      ))}
    </ul>
  );
}

export function OrbitingCircles({ children }) {
  return (
    <div className="bp-orbit" aria-hidden>
      {children.map((child, i) => (
        <div key={i} style={{ "--angle": (360 * i) / children.length + "deg" }}>
          {child}
        </div>
      ))}
    </div>
  );
}
