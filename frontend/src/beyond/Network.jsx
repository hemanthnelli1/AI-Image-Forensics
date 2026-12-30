import { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Scan,
  Gauge,
  Waves,
  AudioLines,
  FileSearch,
  Minimize2,
  ScanSearch,
  ArrowDownRight,
  ArrowRight,
} from "lucide-react";

const icons = [
  Scan,
  Gauge,
  Waves,
  AudioLines,
  FileSearch,
  Minimize2,
  ScanSearch,
];
const positions = [
  [16, 19],
  [14, 46],
  [16, 73],
  [84, 19],
  [86, 46],
  [84, 73],
  [50, 89],
];

function AnimatedBeam({ x, y, active, index }) {
  const id = useId();
  const path = "M 50 46 C " + x + " 46 50 " + y + " " + x + " " + y;
  return (
    <>
      <defs>
        <linearGradient
          id={id}
          x1="50"
          y1="46"
          x2={x}
          y2={y}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#a853f2" />
          <stop offset="1" stopColor={active ? "#ff384b" : "#bc4965"} />
        </linearGradient>
      </defs>
      <path
        d={path}
        fill="none"
        stroke={"url(#" + id + ")"}
        strokeOpacity={active ? 1 : 0.52}
        strokeWidth={active ? 2 : 1}
        vectorEffect="non-scaling-stroke"
      />
      <path
        className="bp-current"
        d={path}
        pathLength="100"
        stroke={active ? "#fff" : "#ff6377"}
        fill="none"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        style={{ animationDelay: -index * 0.47 + "s" }}
      />
    </>
  );
}

export default function Network({ src, evidence, jump }) {
  const [index, set] = useState(0);
  const [label, value, meaning, limit] = evidence.nodes[index];
  const reduce = useReducedMotion();
  return (
    <div className="bp-split bp-network">
      <div className="bp-map">
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
          {positions.map(([x, y], i) => (
            <AnimatedBeam x={x} y={y} active={index === i} index={i} key={i} />
          ))}
        </svg>
        <div className="bp-hub">
          <img src={src} alt="Uploaded evidence" />
          <i />
        </div>
        {positions.map(([x, y], i) => {
          const Icon = icons[i];
          return (
            <button
              key={i}
              style={{ left: x + "%", top: y + "%" }}
              aria-pressed={i === index}
              onClick={() => set(i)}
            >
              <span>
                <Icon size={21} />
              </span>
              {evidence.nodes[i][0]}
            </button>
          );
        })}
      </div>
      <div className="bp-reading" aria-live="polite">
        <motion.div
          key={index}
          initial={reduce ? false : { opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <small>
            0{index + 1} / 07　 {label}
          </small>
          <h3>{value}</h3>
          <p>{meaning}</p>
          <p className="bp-limit">
            <b>Keep in mind</b>
            {limit}
          </p>
        </motion.div>
        <div className="bp-next">
          <button
            className="bp-link"
            onClick={() =>
              jump(
                [0, 1].includes(index)
                  ? "context"
                  : index === 4 || index === 5
                    ? "dna"
                    : "lab",
                {
                  2: "Noise",
                  3: "Frequency",
                  6: evidence.ela ? "ELA" : "Edges",
                }[index],
              )
            }
          >
            {index < 2
              ? "Check image context"
              : [4, 5].includes(index)
                ? "See image DNA"
                : "Open in Pixel Lab"}{" "}
            <ArrowDownRight size={16} />
          </button>
          <button onClick={() => set((index + 1) % evidence.nodes.length)}>
            Next finding <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
