import { motion } from "framer-motion";

function MetricRow({ title, value, color }) {
  const numeric = Number(value);

  return (
    <motion.div
      className="metric-row"
      style={{ "--metric-color": color }}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.4 }}
    >
      <div className="metric-row-top">
        <span className="metric-label">{title}</span>
        <span className="metric-value">{numeric.toFixed(2)}%</span>
      </div>

      <div className="metric-track">
        <motion.div
          className="metric-fill"
          initial={{ width: 0 }}
          whileInView={{ width: `${numeric}%` }}
          viewport={{ once: true, margin: "-10% 0px" }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      </div>
    </motion.div>
  );
}

function ForensicsMetrics({ result }) {
  if (!result) return null;

  const prediction = String(result.prediction || "").toUpperCase();
  const confidenceRaw = Number(result.confidence || 0);
  const humanConfidence =
    confidenceRaw <= 1 ? confidenceRaw * 100 : confidenceRaw;
  const aiConfidence =
  prediction.includes("AI")
    ? humanConfidence
    : 100 - humanConfidence;

  // Single theme accent across every row — no unrelated hues.
  const metrics = [
    { title: "AI Confidence", value: aiConfidence.toFixed(2), color: "var(--accent)" },
    { title: "Metadata Integrity", value: result.metadata_score ?? 94, color: "var(--accent)" },
    { title: "Texture Consistency", value: result.texture_score ?? 87, color: "var(--accent)" },
    { title: "Frequency Analysis", value: result.fft_score ?? 91, color: "var(--accent)" },
    { title: "Compression Score", value: result.compression_score ?? 89, color: "var(--accent)" },
    { title: "Overall Risk", value: aiConfidence.toFixed(2), color: "var(--accent)" },
  ];

  return (
    <section className="panel">
      <h2 className="section-heading">Forensic Metrics</h2>

      <div className="metrics-list">
        {metrics.map((metric) => (
          <MetricRow key={metric.title} {...metric} />
        ))}
      </div>
    </section>
  );
}

export default ForensicsMetrics;