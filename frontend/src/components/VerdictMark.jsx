import { motion } from "framer-motion";
import { ShieldCheck, ShieldAlert } from "lucide-react";

/**
 * VerdictMark — the signature glyph of the platform.
 * Uses the same Shield language as the History list: a solid check
 * for an authentic image, an alert for one classified as AI-generated.
 */
function VerdictMark({ isFake = false, size = 92 }) {
  const color = isFake ? "#ff2b3d" : "#f2f0ec";
  const Icon = isFake ? ShieldAlert : ShieldCheck;

  return (
    <motion.div
      className="verdict-mark"
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color,
        filter: `drop-shadow(0 0 14px ${isFake ? "rgba(255,43,61,.5)" : "rgba(242,240,236,.3)"})`,
      }}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <Icon size={size * 0.62} strokeWidth={1.6} />
    </motion.div>
  );
}

export default VerdictMark;