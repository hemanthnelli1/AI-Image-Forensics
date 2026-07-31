import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ShieldAlert, ShieldCheck, LoaderCircle } from "lucide-react";

import { fetchHistory } from "../api";

function History() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();
  }, []);

  async function loadHistory() {
    try {
      const data = await fetchHistory();

      if (Array.isArray(data)) {
        setHistory(data);
      } else if (Array.isArray(data.history)) {
        setHistory(data.history);
      } else {
        setHistory([]);
      }
    } catch (err) {
      console.error(err);
      setHistory([]);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="state-block">
        <LoaderCircle className="spin" size={30} />
        <h3 className="state-title">Loading Analysis History</h3>
      </div>
    );
  }

  return (
    <motion.section
      className="history-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="page-head">
        <span className="eyebrow">Archive</span>
        <h1 className="page-title">Analysis History</h1>
        <p className="page-sub">Previously analyzed images</p>
      </div>

      {history.length === 0 ? (
        <div className="state-block">
          <h2 className="state-title">No History Available</h2>
          <p>Analyze an image to create your first forensic record.</p>
        </div>
      ) : (
        <div className="history-list">
          {history.map((item, index) => {
            const isFake = String(item.prediction || "")
  .toUpperCase()
  .includes("AI");

            return (
              <motion.div
                key={item.id || index}
                className="history-row"
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10% 0px" }}
              >
                <div className="history-thumb">
                  {item.image_path && (
                    <img src={item.image_path} alt="History" />
                  )}
                </div>

                <div className="history-info">
                  <div className="history-verdict">
                    {fake ? (
                      <ShieldAlert size={18} className="accent" />
                    ) : (
                      <ShieldCheck size={18} />
                    )}
                    <span className={fake ? "accent" : ""}>
                      {item.prediction}
                    </span>
                  </div>
                  <span className="history-filename">
                    {item.filename || "Unknown"}
                  </span>
                </div>

                <div className="history-meta">
                  <span className="history-meta-label">Confidence</span>
                  <span className="history-meta-value">
                    {Number(item.confidence || 0).toFixed(2)}%
                  </span>
                </div>

                <div className="history-meta">
                  <span className="history-meta-label">Date</span>
                  <span className="history-meta-value">
                    {item.created_at || "N/A"}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.section>
  );
}

export default History;
