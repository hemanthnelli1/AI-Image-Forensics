import { useState, useRef, useEffect } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowUp,
  ScanText,
  FileImage,
  Focus,
  Aperture,
  Palette,
  Layers,
} from "lucide-react";
import { answerFor } from "./evidence";
import { OrbitingCircles, AnimatedList, TextGenerateEffect } from "./Motion";

export function Context({ evidence: e, src, file, ocr, setOCR }) {
  const controller = useRef();
  useEffect(() => () => controller.current?.abort(), []);
  async function scan() {
    controller.current = new AbortController();
    const signal = controller.current.signal;
    setOCR({ busy: true });
    const timer = setTimeout(() => {
      controller.current.abort();
      setOCR({ failed: true });
    }, 45000);
    try {
      const { read } = await import("./ocr");
      if (signal.aborted) return;
      const result = await read(file, signal);
      if (!signal.aborted) setOCR(result);
    } catch {
      if (!signal.aborted) setOCR({ failed: true });
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    <div className="bp-split bp-context">
      <div>
        <small>Likely image type　/　Visual estimate</small>
        <h3>{e.context.title}</h3>
        <AnimatedList
          items={[
            e.context.reason,
            e.context.advice,
            ...(e.warning ? [e.warning] : []),
          ]}
        />
        <button className="bp-link" onClick={scan} disabled={ocr?.busy}>
          <ScanText size={18} />
          {ocr?.busy ? "Reading locally…" : "Check English text"}
        </button>
        <p>
          Optional text recognition can refine this estimate. It runs on this
          device.
        </p>
        {ocr?.failed && (
          <p role="status">Text recognition is unavailable in this browser.</p>
        )}
        {ocr?.lines != null && (
          <details open>
            <summary>Text check · {ocr.lines} clear lines</summary>
            <pre>{ocr.text || "No readable English text found."}</pre>
          </details>
        )}
      </div>
      <div className="bp-planet">
        <img src={src} alt="Image being assessed" />
        <OrbitingCircles>
          {[FileImage, Focus, Aperture, Palette, Layers].map((Icon) => (
            <Icon key={Icon.displayName} size={19} />
          ))}
        </OrbitingCircles>
      </div>
    </div>
  );
}

const suggestions = [
  "Why this verdict?",
  "Could this be edited?",
  "What does confidence mean?",
  "Can I trust this screenshot?",
  "Where did it come from?",
  "What if metadata is missing?",
  "Which evidence is useful?",
  "What are the limits?",
];

export function Ask({ evidence }) {
  const [query, setQuery] = useState(""),
    [question, ask] = useState(""),
    [idx, set] = useState(0);
  const [focused, focus] = useState(false);
  const ref = useRef(null),
    live = useInView(ref),
    reduce = useReducedMotion();
  useEffect(() => {
    if (!live || reduce || query || focused) return;
    const timer = setInterval(
      () => set((i) => (i + 1) % suggestions.length),
      4100,
    );
    return () => clearInterval(timer);
  }, [live, reduce, query, focused]);
  const send = (text) => {
    if (text.trim()) {
      ask(text.trim());
      setQuery("");
    }
  };
  const answer = question ? answerFor(question, evidence) : "";
  return (
    <div className="bp-ask" ref={ref}>
      <p>
        Ask about this file. Answers use its measurements and a fixed set of
        explanations.
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          send(query || suggestions[idx]);
        }}
      >
        <input
          value={query}
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          onChange={(ev) => setQuery(ev.target.value)}
          aria-label="Ask about this image"
          autoComplete="off"
          maxLength={240}
        />
        <AnimatePresence mode="wait">
          {!query && (
            <motion.span
              aria-hidden
              key={idx}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
            >
              {suggestions[idx]}
            </motion.span>
          )}
        </AnimatePresence>
        <button aria-label="Ask question">
          <ArrowUp size={22} />
        </button>
      </form>
      <div className="bp-questions">
        {suggestions.map((s) => (
          <button key={s} aria-pressed={question === s} onClick={() => send(s)}>
            {s}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {question && (
          <motion.div
            key={question}
            className="bp-answer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <small>{question}</small>
            <p>
              <TextGenerateEffect key={answer} words={answer} />
            </p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

export function Story({ src, pixels: p, evidence: e, result }) {
  const ref = useRef(null),
    reduce = useReducedMotion();
  const [active, set] = useState(0);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start center", "end center"],
  });
  const end = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const chapters = [
    [
      "The image",
      "You uploaded a " + e.format + " file. " + e.context.reason,
      src,
    ],
    [
      "The signals",
      e.tags +
        ". " +
        (p.stats?.detail != null
          ? "Fine detail and edge strength were measured on a copy. "
          : "") +
        (e.fft ? "The spectrum also shows repeating patterns." : ""),
      p.edges,
    ],
    [
      "The findings",
      "The model selected “" +
        e.prediction +
        "” at " +
        e.confidence +
        " confidence. " +
        (e.ela
          ? "JPEG differences show how this file responds to another save."
          : "There is no independent verdict on edits."),
      (e.ela && result.previews?.[1]) || p.noise,
    ],
    ["The limitations", e.context.advice + e.warning, p.noise],
    [
      "The conclusion",
      "The model gives one reading of this " +
        (e.context.key === "unknown"
          ? "image"
          : e.context.title.toLowerCase()) +
        ". To check its origin, ask for the source file and compare it with a trusted copy.",
      src,
    ],
  ];
  return (
    <div className="bp-story" ref={ref}>
      <div className="bp-still">
        <motion.img
          key={active}
          src={chapters[active][2] || src}
          alt={chapters[active][0]}
          initial={reduce ? false : { opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
        />
        <strong>
          0{active + 1}
          <em>.</em>
        </strong>
      </div>
      <div className="bp-steps">
        <motion.i style={{ height: reduce ? "100%" : end }} />
        {chapters.map(([title, copy], i) => (
          <motion.div
            key={title}
            onViewportEnter={() => set(i)}
            viewport={{ margin: "-40% 0px -40% 0px" }}
            className={i === active ? "bp-current-step" : ""}
          >
            <small>Chapter 0{i + 1}</small>
            <h3>{title}</h3>
            <p>{copy}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
