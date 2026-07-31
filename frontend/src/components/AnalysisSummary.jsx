import VerdictMark from "./VerdictMark";
import { useCountUp } from "./useCountUp";

function AnalysisSummary({ result }) {
  if (!result) return null;

  const prediction = String(result.prediction || "UNKNOWN").toUpperCase();
  const confidence = Number(result.confidence || 0);
  const confidencePercent = confidence <= 1 ? confidence * 100 : confidence;
  const fake = prediction.includes("AI");

  const { ref, value } = useCountUp(confidencePercent, { decimals: 2 });

  const summary = fake
    ? `The uploaded image is classified as AI-generated with ${confidencePercent.toFixed(
        2
      )}% confidence. Model explainability and forensic analysis indicate strong synthetic image characteristics.`
    : `The uploaded image is classified as authentic with ${confidencePercent.toFixed(
        2
      )}% confidence. Forensic analysis did not detect significant indicators of AI-generated manipulation.`;

  return (
    <section className="summary-block panel" ref={ref}>
      <div className="summary-head">
        <VerdictMark isFake={fake} size={56} />

        <div>
          <h2 className="section-heading" style={{ marginBottom: ".3rem" }}>
            Analysis Summary
          </h2>
          <p className="summary-eyebrow">AI-generated forensic interpretation</p>
        </div>
      </div>

      <p className="summary-text">{summary}</p>

      <div className="summary-row">
        <div className="summary-item">
          <span className="summary-item-label">Prediction</span>
          <span className={`summary-item-value ${fake ? "accent" : ""}`}>
            {prediction}
          </span>
        </div>

        <div className="summary-item">
          <span className="summary-item-label">Confidence</span>
          <span className="summary-item-value accent">
            {value.toFixed(2)}%
          </span>
        </div>

        <div className="summary-item">
          <span className="summary-item-label">Status</span>
          <span className="summary-item-value">Complete</span>
        </div>
      </div>
    </section>
  );
}

export default AnalysisSummary;