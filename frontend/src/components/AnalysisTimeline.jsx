import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  UploadCloud,
  Cpu,
  FileSearch,
  Eye,
  Radio,
  LayoutGrid,
  FileCheck,
} from "lucide-react";

// "offset" just controls the zigzag (up row vs down row) — horizontal
// placement is handled entirely by flexbox space-between below, so it
// is mathematically guaranteed to be even and centered.
const steps = [
  { title: "Image Uploaded", description: "Input image received", icon: UploadCloud, offset: "up" },
  { title: "AI Classification", description: "CNN model prediction", icon: Cpu, offset: "down" },
  { title: "Metadata Analysis", description: "EXIF inspection", icon: FileSearch, offset: "up" },
  { title: "Grad-CAM", description: "Model explainability", icon: Eye, offset: "down" },
  { title: "FFT Analysis", description: "Frequency domain", icon: Radio, offset: "up" },
  { title: "Texture Analysis", description: "LBP & GLCM features", icon: LayoutGrid, offset: "down" },
  { title: "Report Generated", description: "Complete forensic report", icon: FileCheck, offset: "up" },
];

function curvePath(x1, y1, x2, y2) {
  const midX = (x1 + x2) / 2;
  return `M${x1},${y1} C${midX},${y1} ${midX},${y2} ${x2},${y2}`;
}

function AnalysisTimeline() {
  const diagramRef = useRef(null);
  const iconRefs = useRef([]);
  const [paths, setPaths] = useState([]);
  const [box, setBox] = useState({ w: 0, h: 0 });

  // Measure where the icons actually landed in the DOM and draw curves
  // between those real points — instead of assuming fixed coordinates.
  useLayoutEffect(() => {
    const container = diagramRef.current;
    if (!container) return;

    const measure = () => {
      const containerRect = container.getBoundingClientRect();
      if (!containerRect.width || !containerRect.height) return;

      const centers = iconRefs.current.map((el) => {
        if (!el) return { x: 0, y: 0 };
        const r = el.getBoundingClientRect();
        return {
          x: r.left + r.width / 2 - containerRect.left,
          y: r.top + r.height / 2 - containerRect.top,
        };
      });

      const newPaths = centers
        .slice(0, -1)
        .map((c, i) => curvePath(c.x, c.y, centers[i + 1].x, centers[i + 1].y));

      setPaths(newPaths);
      setBox({ w: containerRect.width, h: containerRect.height });
    };

    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(container);
    window.addEventListener("resize", measure);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div className="panel">
      <h2 className="section-heading">Analysis Pipeline</h2>

      {/* Desktop — flex row, evenly distributed, curves measured live */}
      <div className="pipeline-diagram-wrap">
        <div className="pipeline-diagram" ref={diagramRef}>
          <svg
            className="pipeline-svg"
            viewBox={`0 0 ${box.w || 1} ${box.h || 1}`}
            preserveAspectRatio="none"
          >
            <defs>
              <marker
                id="pipelineArrow"
                markerWidth="9"
                markerHeight="9"
                refX="7"
                refY="4.5"
                orient="auto"
              >
                <path d="M0,0 L9,4.5 L0,9 Z" style={{ fill: "var(--accent)" }} />
              </marker>
            </defs>

            {paths.map((d, i) => (
              <motion.path
                key={i}
                d={d}
                fill="none"
                style={{ stroke: "var(--accent)" }}
                strokeWidth="2.4"
                strokeOpacity="0.55"
                markerEnd="url(#pipelineArrow)"
                initial={{ pathLength: 0, opacity: 0 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true, margin: "-10% 0px" }}
                transition={{ duration: 0.7, delay: i * 0.12, ease: "easeOut" }}
              />
            ))}
          </svg>

          <div className="pipeline-row">
            {steps.map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.title}
                  className={`pipeline-node pipeline-node-${step.offset}`}
                  initial={{ opacity: 0, scale: 0.7 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true, margin: "-10% 0px" }}
                  transition={{ delay: i * 0.12, duration: 0.4 }}
                >
                  <div
                    className="pipeline-node-icon"
                    ref={(el) => (iconRefs.current[i] = el)}
                  >
                    <Icon size={22} strokeWidth={1.8} />
                  </div>
                  <span className="pipeline-node-index">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="pipeline-node-title">{step.title}</span>
                  <span className="pipeline-node-desc">{step.description}</span>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile — simple vertical stacked list, no horizontal scroll at all */}
      <div className="pipeline-mobile-list">
        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <motion.div
              key={step.title}
              className="pipeline-mobile-item"
              initial={{ opacity: 0, x: -14 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-10% 0px" }}
              transition={{ delay: i * 0.06, duration: 0.4 }}
            >
              <div className="pipeline-mobile-rail">
                <div className="pipeline-node-icon small">
                  <Icon size={18} strokeWidth={1.8} />
                </div>
                {i < steps.length - 1 && (
                  <span className="pipeline-mobile-connector" />
                )}
              </div>

              <div className="pipeline-mobile-copy">
                <span className="pipeline-node-index">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="pipeline-node-title">{step.title}</span>
                <span className="pipeline-node-desc">{step.description}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export default AnalysisTimeline;