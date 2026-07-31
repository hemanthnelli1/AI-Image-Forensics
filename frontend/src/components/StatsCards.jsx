import { useCountUp } from "./useCountUp";

function StatCol({ label, numeric, decimals = 0, suffix = "", staticValue, accent }) {
  const { ref, value } = useCountUp(numeric ?? 0, { decimals });

  return (
    <div className="stat-col" ref={ref}>
      <span className="stat-label">{label}</span>
      <span className={`stat-value ${accent ? "accent" : ""}`}>
        {numeric !== undefined ? `${value}${suffix}` : staticValue}
      </span>
    </div>
  );
}

function StatsCards({ result }) {
  if (!result) return null;

  const confidence = Number(result.confidence || 0);
  const confidencePercent = confidence <= 1 ? confidence * 100 : confidence;
  const isFake = String(result.prediction || "")
  .toUpperCase()
  .includes("AI");

  return (
    <div className="stats-strip">
      <StatCol label="Prediction" staticValue={result.prediction} accent={isFake} />
      <StatCol
        label="Confidence"
        numeric={confidencePercent}
        decimals={2}
        suffix="%"
        accent={isFake}
      />
      <StatCol label="Status" staticValue="Completed" />
      <StatCol label="Images" staticValue="4" />
    </div>
  );
}

export default StatsCards;