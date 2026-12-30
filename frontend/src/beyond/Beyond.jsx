import { useEffect, useRef, useState } from "react";
import {
  motion,
  MotionConfig,
  useInView,
  useScroll,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import { describe } from "./evidence";
import { TextGenerateEffect, Magnet } from "./Motion";
import Field from "./Field";
import DNA from "./DNA";
import Network from "./Network";
import PixelLab from "./PixelLab";
import { Context, Ask, Story } from "./Interpret";
import "./beyond.css";

const sections = [
  [
    "network",
    "Evidence Network",
    "Tap a circle to explore one finding at a time.",
  ],
  ["dna", "Image DNA", "Use the fingerprint to compare two copies of a file."],
  ["lab", "Pixel Lab", "Choose a view to explore hidden details."],
  [
    "context",
    "Image Context",
    "How much can the model tell you about this image?",
  ],
  ["ask", "Ask Evidence", ""],
  ["story", "Evidence Story", ""],
];

function Chapter({ index, children }) {
  const ref = useRef(null);
  const active = useInView(ref, { margin: "80px 0px" });
  const [id, name, hint] = sections[index];
  return (
    <section ref={ref} data-active={active} id={"bp-" + id} aria-label={name}>
      <div className="bp-title">
        <small>0{index + 1} / 06</small>
        <h2>
          <TextGenerateEffect words={name} />
          <em>.</em>
        </h2>
        {hint && <p>{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function useInspection(file) {
  const [pixels, update] = useState({});
  useEffect(() => {
    let worker;
    const urls = [];
    function link(blob) {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      return url;
    }
    const fail = () =>
      update((prev) => ({ ...prev, failed: true, done: true }));
    try {
      worker = new Worker(new URL("./inspect.worker.js", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        const { edgeBlob, noiseBlob, ...next } = data;
        if (edgeBlob) {
          next.edges = link(edgeBlob);
          next.noise = link(noiseBlob);
        }
        update((prev) => ({ ...prev, ...next }));
        if (next.done) worker.terminate();
      };
      worker.onerror = fail;
      worker.postMessage(file);
    } catch {
      fail();
    }
    return () => {
      worker?.terminate();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [file]);
  return pixels;
}

export default function Beyond({ file, src, result }) {
  const pixels = useInspection(file);
  const [ocr, setOCR] = useState(null),
    [layer, select] = useState("Edges");
  const evidence = describe(result, file, pixels, ocr);
  const ref = useRef(null),
    reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-25, 25]);
  const active = useInView(ref);
  function jump(id, layer) {
    if (layer) select(layer);
    document
      .getElementById("bp-" + id)
      ?.scrollIntoView({ behavior: reduce ? "instant" : "smooth" });
  }
  return (
    <MotionConfig reducedMotion="user">
      <div className="bpx">
        <div ref={ref} className="bp-intro" id="bp-start" data-active={active}>
          <Field
            histogram={pixels.stats?.histogram}
            progress={scrollYProgress}
          />
          <i className="bp-light" />
          <motion.div className="bp-copy" style={{ y: reduce ? 0 : y }}>
            <small>TRUELENSX　/　02</small>
            <h2>
              <TextGenerateEffect words="Beyond the pixels" />
              <em>.</em>
            </h2>
            <p>Every image has a story. Explore the evidence behind yours.</p>
            <Magnet onClick={() => jump("network")}>
              Explore the evidence <ChevronDown size={18} />
            </Magnet>
          </motion.div>
        </div>
        <div
          className="bp-nav"
          role="navigation"
          aria-label="Beyond the Pixels"
        >
          {sections.map(([id, name]) => (
            <button key={id} onClick={() => jump(id)}>
              {name}
            </button>
          ))}
        </div>
        {pixels.failed && (
          <p>
            Local image processing unavailable. Some layers and measurements
            cannot be shown.
          </p>
        )}
        <Chapter index={0}>
          <Network src={src} evidence={evidence} jump={jump} />
        </Chapter>
        <Chapter index={1}>
          <DNA
            file={file}
            evidence={evidence}
            pixels={pixels}
            result={result}
          />
        </Chapter>
        <Chapter index={2}>
          <PixelLab
            result={result}
            src={src}
            pixels={pixels}
            evidence={evidence}
            layer={layer}
            select={select}
          />
        </Chapter>
        <Chapter index={3}>
          <Context
            evidence={evidence}
            src={src}
            file={file}
            ocr={ocr}
            setOCR={setOCR}
          />
        </Chapter>
        <Chapter index={4}>
          <Ask evidence={evidence} />
        </Chapter>
        <Chapter index={5}>
          <Story
            src={src}
            evidence={evidence}
            pixels={pixels}
            result={result}
          />
        </Chapter>
        <button className="bp-link" onClick={() => jump("start")}>
          Back to Beyond the Pixels <ArrowUpRight size={17} />
        </button>
      </div>
    </MotionConfig>
  );
}
