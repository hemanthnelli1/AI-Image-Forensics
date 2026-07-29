import { motion } from "framer-motion";
import { Crown } from "lucide-react";

/**
 * RoyalSeal — the signature element of the platform.
 * A verdict is rendered as a royal wax seal: a solid gold seal
 * for authentic images, a fractured seal for AI-generated ones —
 * echoing a broken seal of authenticity on a tampered decree.
 */
function RoyalSeal({ isFake = false, size = 92 }) {
  const ringColor = isFake ? "#e0405a" : "#2fbf85";
  const glowClass = isFake ? "seal-glow-fake" : "seal-glow-real";

  return (
    <motion.div
      className={`royal-seal ${glowClass}`}
      style={{ width: size, height: size }}
      initial={{ scale: 0.4, opacity: 0, rotate: -25 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{
        type: "spring",
        stiffness: 220,
        damping: 14,
        delay: 0.15,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
      >
        <defs>
          <radialGradient id="sealGold" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#f6e3a8" />
            <stop offset="45%" stopColor="#d9b25c" />
            <stop offset="100%" stopColor="#8f6a24" />
          </radialGradient>
          <linearGradient id="sealRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={ringColor} stopOpacity="0.9" />
            <stop offset="100%" stopColor={ringColor} stopOpacity="0.3" />
          </linearGradient>
        </defs>

        <motion.circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="url(#sealRing)"
          strokeWidth="3"
          strokeDasharray="4 3"
          initial={{ rotate: 0 }}
          animate={{ rotate: 360 }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "50px 50px" }}
        />

        <circle cx="50" cy="50" r="38" fill="url(#sealGold)" stroke="#5c421a" strokeWidth="1.5" />

        <circle cx="50" cy="50" r="32" fill="none" stroke="#5c421a" strokeWidth="0.75" opacity="0.5" />

        {isFake && (
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.4 }}
          >
            <path
              d="M50 14 L45 40 L58 46 L40 78"
              fill="none"
              stroke="#2a1607"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              style={{
                strokeDasharray: 1,
                strokeDashoffset: 0,
              }}
            />
          </motion.g>
        )}
      </svg>

      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#2a1607",
        }}
      >
        <Crown size={size * 0.32} strokeWidth={2.2} />
      </div>
    </motion.div>
  );
}

export default RoyalSeal;
