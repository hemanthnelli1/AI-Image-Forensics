import { useState } from "react";
import { downloadReport } from "../api";
import History from "./History";
import toast from "react-hot-toast";

export function ReportLinks({ item }) {
  const [loading, L] = useState(false);
  async function open(save) {
    const tab = save ? null : window.open("", "_blank");
    if (tab) {
      tab.opener = null;
      tab.document.body.textContent = "Loading TrueLensX report…";
    }
    L(true);
    try {
      const blob = await downloadReport(item.report.split("/").pop());
      if ((await blob.slice(0, 5).text()) !== "%PDF-") throw Error();
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.replace(url);
      else {
        const a = document.createElement("a");
        a.download = "TrueLensX-" + item.id + ".pdf";
        a.href = url;
        a.click();
        if (!save) toast("Popup blocked. Downloaded instead.");
      }
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch {
      tab?.close();
      toast.error("PDF unavailable or expired. Reanalyze to regenerate.");
    } finally {
      L(false);
    }
  }
  return item.report ? (
    <div className="tools">
      <button disabled={loading} onClick={() => open(false)}>
        {loading ? "Opening…" : "View report"}
      </button>
      <button disabled={loading} onClick={() => open(true)}>
        Download PDF
      </button>
    </div>
  ) : (
    <p>Report unavailable</p>
  );
}
export default function Report() {
  return <History reports />;
}
