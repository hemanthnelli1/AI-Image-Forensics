import { useState } from "react";
import { motion } from "framer-motion";
import { Download, ExternalLink, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";

import { downloadReport } from "../api";

const CONTENTS = [
  "Prediction result",
  "Grad-CAM visualization",
  "Error Level Analysis",
  "FFT analysis",
  "Metadata",
  "Texture descriptors",
  "Compression analysis",
  "Confidence scores",
];

function Report({ reportId }) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    if (!reportId) {
      toast.error("No report available.");
      return;
    }

    try {
      setLoading(true);

      const blob = await downloadReport(reportId);

      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;
      link.download = `Forensics_Report_${reportId}.pdf`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      window.URL.revokeObjectURL(url);

      toast.success("Report downloaded.");
    } catch (error) {
      console.error(error);

      toast.error("Unable to download report.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.section
      className="report-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="page-head">
        <span className="eyebrow">Export</span>
        <h1 className="page-title">Forensics Report</h1>
        <p className="page-sub">
          Download the complete PDF report of this analysis.
        </p>
      </div>

      <div className="report-block">
        <ol className="report-contents">
          {CONTENTS.map((item, i) => (
            <li key={item}>
              <span className="report-index">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>

        <div className="report-actions">
          <button
            className="btn-primary"
            disabled={loading}
            onClick={handleDownload}
          >
            {loading ? (
              <>
                <LoaderCircle className="spin" size={16} />
                Preparing
              </>
            ) : (
              <>
                <Download size={16} />
                Download PDF
              </>
            )}
          </button>

          {reportId && (
            <a
              href={`/api/report/${reportId}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
            >
              <ExternalLink size={16} />
              Open Report
            </a>
          )}
        </div>
      </div>
    </motion.section>
  );
}

export default Report;
