import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

import Upload from "../components/Upload";
import Results from "../components/Results";

import { uploadImage, healthCheck, quickVerdict } from "../api";

function prepareImage(file, original) {
  let resolveInput, resolveMaps, worker, timer;
  const input = new Promise((resolve) => {
    resolveInput = resolve;
  });
  const maps = new Promise((resolve) => {
    resolveMaps = resolve;
  });
  const urls = [original];
  let photo = false;
  const finish = (images) => {
    clearTimeout(timer);
    worker?.terminate();
    resolveInput(null);
    if (images) urls.push(...images.map((image) => URL.createObjectURL(image)));
    resolveMaps(images ? urls : null);
  };
  try {
    worker = new Worker(new URL("../previews.worker.js", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }) => {
      photo ||= !!data.photo;
      if (data.input)
        resolveInput(new Blob([data.input], { type: "application/x-rgb-f32" }));
      else finish(data.images);
    };
    worker.onerror = () => finish();
    timer = setTimeout(() => finish(), 7000);
    worker.postMessage(file);
  } catch {
    finish();
  }
  return {
    input,
    maps,
    get photo() {
      return photo;
    },
    dispose() {
      finish();
      urls.forEach((url) => URL.revokeObjectURL(url));
    },
  };
}

import api, { nonce } from "../api";
import { Flow } from "../components/Results";

export async function validate(file) {
  if (!file || !/\.(png|jpe?g|webp|bmp)$/i.test(file.name))
    throw Error("Choose a still JPG, PNG, WebP or BMP.");
  if (file.size > 20971520) throw Error("Maximum size is 20 MiB.");
  const bytes = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  const header = new TextDecoder("latin1").decode(bytes);
  if (
    (header.startsWith("\x89PNG") && header.includes("acTL")) ||
    (header.includes("ANIM") && header.startsWith("RIFF"))
  )
    throw Error("Animated files are unsupported. Export a still frame.");
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw Error("Unable to decode this image.");
  }
  const { width: w, height: h } = bitmap;
  bitmap.close();
  if (w * h > 24e6 || Math.max(w, h) > 16000 || Math.min(w, h) < 8)
    throw Error("Use 8–16,000 pixels per side, up to 24 megapixels.");
}

export default function Dashboard() {
  const current = useRef(null),
    work = useRef(null),
    seq = useRef(0);
  const [file, setFile] = useState(null),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false);
  const [stages, setStages] = useState([]),
    [health, setHealth] = useState("Checking"),
    [early, setEarly] = useState(null);
  const [message, setMessage] = useState("");
  async function check() {
    setHealth("Starting or checking");
    try {
      const data = await healthCheck();
      setHealth(data.readiness || "Readiness unknown");
      if (data.readiness === "Model loading") setTimeout(check, 4000);
    } catch {
      setHealth("Unreachable");
    }
  }
  function cancel() {
    const job = work.current;
    work.current = null;
    if (job) {
      job.abort.abort();
      clearInterval(job.timer);
      api.delete("/progress/" + job.id, { timeout: 5000 }).catch(() => {});
    }
    setBusy(false);
    setMessage(
      "Stopped waiting. An active operation may finish before cancellation.",
    );
  }
  async function select(image) {
    const n = ++seq.current;
    try {
      if (image) await validate(image);
      if (n !== seq.current) return;
      if (work.current) cancel();
      current.current?.dispose();
      const url = image && URL.createObjectURL(image);
      current.current = image && { ...prepareImage(image, url), url };
      setFile(image);
      setResult(null);
      setStages([]);
      setMessage("");
      setEarly(null);
    } catch (e) {
      toast.error(e.message);
    }
  }
  useEffect(() => {
    check();
    const paste = (e) => {
      if (!e.target.closest("input,textarea") && e.clipboardData.files.length)
        select(e.clipboardData.files[0]);
    };
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("paste", paste);
      seq.current++;
      current.current?.dispose();
      if (work.current) cancel();
    };
  }, []);
  async function analyze() {
    const job = { id: nonce(), abort: new AbortController() };
    work.current = job;
    const signal = job.abort.signal;
    setResult(null);
    setBusy(true);
    setStages([]);
    setMessage("");
    setEarly(null);
    requestAnimationFrame(() =>
      document.querySelector("#progress")?.scrollIntoView({ block: "center" }),
    );
    const prep = current.current;
    prep.maps.then((images) => {
      if (work.current === job && images) setEarly((e) => ({ ...e, images }));
    });
    prep.input
      .then(async (body) => {
        if (
          !body ||
          file.type !== "image/jpeg" ||
          !prep.photo ||
          signal.aborted
        )
          return;
        const score = await quickVerdict(body, signal);
        if (work.current === job) setEarly((e) => ({ ...e, score }));
      })
      .catch(() => {});
    let pending = false;
    job.timer = setInterval(async () => {
      if (pending) return;
      pending = true;
      try {
        const { data } = await api.get("/progress/" + job.id, {
          signal,
          timeout: 4500,
        });
        if (work.current === job && data.stages?.length) {
          setStages(data.stages);
          if (data.initial) setEarly((e) => ({ ...e, initial: data.initial }));
        }
      } catch {
        /* Final response includes the complete event log. */
      } finally {
        pending = false;
      }
    }, 700);
    try {
      const res = await uploadImage(file, job.id, signal);
      if (work.current !== job) return;
      setResult(res);
      setStages(res.stages);
      requestAnimationFrame(() =>
        document.querySelector("#overview")?.scrollIntoView(),
      );
    } catch (e) {
      if (!signal.aborted)
        setMessage(
          e.response?.data?.message ||
            (e.code === "ECONNABORTED"
              ? "Investigation timed out. Check History before retrying."
              : "Investigation unavailable. Check the backend and retry."),
        );
    } finally {
      clearInterval(job.timer);
      if (work.current === job) {
        work.current = null;
        setBusy(false);
        setEarly(null);
      }
    }
  }
  return (
    <motion.div
      className="dashboard lab"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <section className="hero">
        <span className="eyebrow">Adaptive Forensic Intelligence</span>
        <h1 className="hero-headline">TrueLensX.</h1>
        <p className="hero-tagline">
          See beyond the image<span className="accent">.</span> Understand the
          evidence<span className="accent">.</span>
        </p>
        <div className="hero-bottom">
          <p className="hero-description">
            Inspect image structure, model signals and source clues. Bring a
            second version to compare what changed.
          </p>
          <div className="hero-status">
            <span
              className={
                "status-dot " +
                (health === "Model ready" ? "online" : "offline")
              }
            />
            <span className="status-label">Backend — {health}</span>
            <button className="btn-ghost" onClick={check}>
              Refresh
            </button>
          </div>
        </div>
      </section>
      <section className={"upload-section " + (busy ? "scanning" : "")}>
        <Upload
          selectedFile={file}
          preview={current.current?.url}
          onSelect={select}
        />
        <div className="action-row">
          <button
            className="btn-primary"
            disabled={!file || busy}
            onClick={analyze}
          >
            {busy ? "Investigating…" : "Analyze image"}
          </button>
          <button
            className="btn-ghost"
            onClick={busy ? cancel : () => select(null)}
          >
            {busy ? "Cancel" : "Clear"}
          </button>
        </div>
        <p className="fine">
          Analyze sends the image to TrueLensX on Render and eligible photo
          inputs to Vercel. Cases are temporary, cleared after about 24 hours or
          earlier on restart. Anyone with a file link can access it. Avoid
          sensitive uploads.
        </p>
        {message && <p role="alert">{message}</p>}
      </section>
      {busy && (
        <div id="progress" className="plate" aria-live="polite">
          <h2>
            {stages.length ? "Live investigation" : "Connecting & uploading"}
          </h2>
          {early?.initial && (
            <div className="initial">
              <span className="code">{early.initial.labels.join(" · ")}</span>
              <p>
                {early.initial.raw_score == null
                  ? "No applicable model result"
                  : early.initial.raw_score === 0.5
                    ? "Inconclusive model output"
                    : early.initial.raw_score > 0.5
                      ? "AI class favored by the model"
                      : "Photographic class favored by the model"}{" "}
                · Authenticity unverified
              </p>
            </div>
          )}
          <Flow stages={stages} />
          {early?.images && (
            <div className="strip">
              {early.images.map((src, i) => (
                <figure key={src}>
                  <img src={src} />
                  <figcaption>
                    {["Original", "ELA", "Frequency", "Texture"][i]}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <p>
            {early?.images ? "Local previews" : "Processing"} · full evidence
            pending
            {!early?.initial && early?.score != null
              ? " · preliminary model output received"
              : ""}
          </p>
        </div>
      )}
      {result && (
        <Results key={result.id} result={result} local={current.current.url} />
      )}
    </motion.div>
  );
}
