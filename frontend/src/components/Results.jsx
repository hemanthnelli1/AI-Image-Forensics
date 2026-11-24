import { motion } from "framer-motion";
import StatsCards from "./StatsCards";
import ConfidenceGauge from "./ConfidenceGauge";
import AnalysisTimeline from "./AnalysisTimeline";
import ImageComparison from "./ImageComparison";
import AnalysisSummary from "./AnalysisSummary";
import ForensicsMetrics from "./ForensicsMetrics";
import VerdictMark from "./VerdictMark";

import { Download, Image as ImageIcon, Cpu } from "lucide-react";

const API = (
  import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || "/api"
).replace("/api", "");
const resolveUrl = (path) =>
  !path ? null : path.startsWith("http") ? path : `${API}${path}`;

function Results({ result }) {
  if (!result) return null;

  const prediction = result.prediction || "Unknown";
  const confidence = Number(result.confidence || 0);
  const confidencePercent = confidence <= 1 ? confidence * 100 : confidence;
  const isFake = String(prediction).toUpperCase().includes("AI");

  const analysis = result.analysis || {};
  // Single-accent theme: fake uses the brand accent, authentic uses off-white.
  // No secondary hues (e.g. green) so the verdict never clashes with the palette.
  const verdictColor = isFake ? "#ff2b3d" : "#f2f0ec";

  const fadeUp = {
    initial: { opacity: 0, y: 32 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-10% 0px" },
    transition: { duration: 0.55, ease: "easeOut" },
  };

  return (
    <motion.section
      className="results-block"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* ================= Verdict + Confidence + Risk strip ================= */}

      <motion.div className={`verdict-strip ${isFake ? "is-fake" : "is-real"}`} {...fadeUp}>
        <div className={`verdict-mark-col ${isFake ? "is-fake" : "is-real"}`}>
          <VerdictMark isFake={isFake} size={72} />
          <span className={`verdict-label ${isFake ? "accent" : ""}`}>
  {isFake ? "AI GENERATED" : "AUTHENTIC"}
</span>
        </div>

        <StatsCards result={result} />
      </motion.div>

      <motion.div className="gauge-panel" {...fadeUp}>
        <ConfidenceGauge confidence={confidencePercent} color={verdictColor} />
      </motion.div>

      <motion.div {...fadeUp}>
        <AnalysisTimeline />
      </motion.div>

      <motion.div {...fadeUp}>
        <AnalysisSummary result={result} />
      </motion.div>

      <motion.div {...fadeUp}>
        <ForensicsMetrics result={result} />
      </motion.div>

      <motion.div className="panel" {...fadeUp}>
        <ImageComparison result={result} />
      </motion.div>

      {/* ================= Metadata ================= */}

      <motion.div className="details-grid" {...fadeUp}>
        <div className="info-card">
          <div className="info-heading">
            <Cpu size={16} />
            <h3>Forensic Analysis</h3>
          </div>

          <table>
            <tbody>
              {Object.entries(analysis).map(([key, value]) => (
                <tr key={key}>
                  <td>{key}</td>
                  <td>
                    {typeof value === "object" && value !== null ? (
                      <pre>{JSON.stringify(value, null, 2)}</pre>
                    ) : (
                      String(value)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* ================= Actions ================= */}

      <motion.div className="result-actions" {...fadeUp}>
        {resolveUrl(result.report_url) && (
          <a
            href={resolveUrl(result.report_url)}
            className="btn-primary"
            target="_blank"
            rel="noreferrer"
          >
            <Download size={20} />
            Download Report
          </a>
        )}

        {resolveUrl(result.original_image) && (
          <a
            href={resolveUrl(result.original_image)}
            className="btn-secondary"
            target="_blank"
            rel="noreferrer"
          >
            <ImageIcon size={20} />
            View Original
          </a>
        )}
      </motion.div>
    </motion.section>
  );
}

export default Results;
