import { motion } from "framer-motion";
import { useCountUp } from "./useCountUp";

function ConfidenceGauge({ confidence = 0, color = "#ff2b3d" }) {
  const target = Math.min(100, Math.max(0, Number(confidence)));
  const { ref, value } = useCountUp(target, { decimals: 1 });

  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="confidence-gauge" ref={ref} style={{ filter: `drop-shadow(0 0 16px ${color}55)` }}>
      <svg width="168" height="168" viewBox="0 0 168 168">
        <circle
          cx="84"
          cy="84"
          r={radius}
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="2.4"
          fill="none"
        />

        <motion.circle
          cx="84"
          cy="84"
          r={radius}
          stroke={color}
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          style={{ strokeDashoffset: offset }}
          transform="rotate(-90 84 84)"
        />

        <text x="84" y="80" textAnchor="middle" fontSize="28" fill="#f2f0ec" fontWeight="800">
          {value.toFixed(1)}
        </text>

        <text x="84" y="102" textAnchor="middle" fontSize="11" fill="#c9c5c0" fontWeight="600">
          PERCENT CONFIDENT
        </text>
      </svg>

      <span className="gauge-caption">Model Confidence</span>
    </div>
  );
}

export default ConfidenceGauge;