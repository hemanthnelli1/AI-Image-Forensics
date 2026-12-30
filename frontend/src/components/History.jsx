import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Results from "./Results";
import { ReportLinks } from "./Report";
import api, { asset, fetchHistory } from "../api";
import toast from "react-hot-toast";

export default function History({ reports = false }) {
  const [rows, set] = useState([]),
    [state, S] = useState("Loading cases…"),
    [search, Q] = useState(""),
    [filter, F] = useState(""),
    [item, I] = useState(null);
  function load() {
    S("Loading cases…");
    fetchHistory()
      .then((res) => {
        set(res.history.filter((r) => r.findings));
        S("");
      })
      .catch(() => S("Archive unavailable. Try refreshing."));
  }
  useEffect(() => {
    load();
  }, []);
  async function remove(r) {
    if (!confirm("Delete this case, its image, maps and report permanently?"))
      return;
    try {
      await api.delete("/history/" + r.id);
      set((old) => old.filter((x) => x.id !== r.id));
    } catch {
      toast.error("Could not delete case. Refresh and retry.");
    }
  }
  if (item)
    return (
      <div className="lab">
        <button onClick={() => I(null)}>← Back to cases</button>
        <Results result={item} />
      </div>
    );
  const shown = rows.filter(
    (r) =>
      (!filter || r.context.labels.includes(filter)) &&
      [r.filename, r.id, r.findings.main, r.status]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className="lab archive">
      <span className="eyebrow">TrueLensX / This browser</span>
      <h1 className="hero-headline">{reports ? "Reports" : "History"}.</h1>
      <p>
        Temporary cases expire in about 24 hours and may disappear on restart.
        Save important PDFs now.
      </p>
      <div className="tools">
        <input
          type="search"
          aria-label="Search cases"
          placeholder="Filename, finding, status or ID"
          value={search}
          onChange={(e) => Q(e.target.value)}
        />
        <select
          aria-label="Image type"
          value={filter}
          onChange={(e) => F(e.target.value)}
        >
          <option value="">All types</option>
          {[...new Set(rows.flatMap((r) => r.context.labels))].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <button onClick={load}>Refresh</button>
      </div>
      {state ? (
        <p>{state}</p>
      ) : shown.length === 0 ? (
        <div className="plate">
          <h2>{rows.length ? "No matches" : "No saved cases"}</h2>
          <Link to="/">Investigate an image →</Link>
        </div>
      ) : (
        shown.map((r) => (
          <article className="plate" key={r.id}>
            <div className="brief">
              <img
                src={asset(r.layers.Original || r.original_image)}
                alt="Case thumbnail"
              />
              <div>
                <span className="code">
                  {r.id} · {r.status}
                </span>
                <h3>{r.filename}</h3>
                <p>
                  {r.context.labels.join(", ")} · {r.findings.main}
                </p>
                <p>{new Date(r.date).toLocaleString()}</p>
              </div>
            </div>
            <div className="tools">
              <button
                onClick={() => {
                  I(r);
                  window.scrollTo(0, 0);
                }}
              >
                Reopen
              </button>
              <ReportLinks item={r} />
              <button onClick={() => remove(r)}>Delete</button>
            </div>
          </article>
        ))
      )}
    </section>
  );
}
