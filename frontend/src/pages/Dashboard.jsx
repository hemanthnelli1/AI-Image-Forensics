import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

import Upload from "../components/Upload";
import Results from "../components/Results";
import Loader from "../components/Loader";
import BeyondThePixels from "../beyond/Entry";

import { uploadImage, healthCheck, quickVerdict } from "../api";

function prepareImage(file, original) {
  let resolveInput, resolveMaps, worker, timer;
  const input = new Promise(resolve => { resolveInput = resolve; });
  const maps = new Promise(resolve => { resolveMaps = resolve; });
  const urls = [original];
  if (file.size <= 4 * 1024 * 1024) resolveInput(file);
  const finish = (images) => {
    clearTimeout(timer);
    worker?.terminate();
    resolveInput(null);
    if (images) urls.push(...images.map(image => URL.createObjectURL(image)));
    resolveMaps(images ? urls : null);
  };
  try {
    worker = new Worker(new URL("../previews.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      if (data.input) resolveInput(new Blob([data.input], { type: "application/x-rgb-f32" }));
      else finish(data.images);
    };
    worker.onerror = () => finish();
    timer = setTimeout(() => finish(), 7000);
    worker.postMessage(file);
  } catch {
    finish();
  }
  return { input, maps, dispose() {
    finish();
    urls.forEach(url => URL.revokeObjectURL(url));
  }};
}

function Dashboard() {
  const requestId = useRef(0);
  const prepared = useRef(null);
  useEffect(() => () => prepared.current?.dispose(), []);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);

  const [loading, setLoading] = useState(false);

  const [result, setResult] = useState(null);

  const [backendStatus, setBackendStatus] = useState("Checking...");

  const checkBackend = async () => {
    try {
      const res = await healthCheck();
      if (res.success) {
        setBackendStatus("Online");
      } else {
        setBackendStatus("Offline");
      }
    } catch (e) {
      console.error(e);
      setBackendStatus("Offline");
    }
  };

  const handleFileSelect = (file) => {
    requestId.current++;
    setLoading(false);
    prepared.current?.dispose();
    prepared.current = null;
    if (!file) {
      setSelectedFile(null);
      setResult(null);
      setPreview(null);
      return;
    }

    setSelectedFile(file);
    setResult(null);

    const url = URL.createObjectURL(file);
    setPreview(url);
    prepared.current = prepareImage(file, url);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    const id = ++requestId.current;

    try {
      setLoading(true);

      const { input, maps } = prepared.current;
      const full = uploadImage(selectedFile);
      const quick = input.then(body => body ? quickVerdict(body) : Promise.reject());
      const first = await Promise.any([quick, full]);
      const previews = await maps;
      const response = { ...first, previews };
      if (id !== requestId.current) return;

      setResult(response);
      setLoading(false);
      if (!response.original_image) {
        toast.success("Verdict ready. Loading forensic images…");
        try {
          const complete = await full;
          if (id !== requestId.current) return;
          setResult({ ...complete, previews });
        } catch {
          if (id === requestId.current) {
            setBackendStatus("Offline");
            toast.error("Verdict available. Report unavailable.");
          }
          return;
        }
      }
      setBackendStatus("Online");
      toast.success("Analysis completed!");
    } catch (error) {
      if (id !== requestId.current) return;
      console.error(error);

      toast.error("Analysis failed.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  const handleReset = () => {
    requestId.current++;
    prepared.current?.dispose();
    prepared.current = null;
    setSelectedFile(null);
    setPreview(null);
    setResult(null);
  };

  useEffect(() => {
    checkBackend();
  }, []);

  return (
    <motion.div
      className="dashboard"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <section className="hero">
        <span className="eyebrow">Forensic Image Analysis</span>

        <h1 className="hero-headline">
          TRUELENS.
        </h1>
        <p className="hero-tagline">
          See Beyond Reality<span className="accent">.</span>
        </p>

        <div className="hero-bottom">
          <p className="hero-description">
            Every image submitted is examined under full forensic scrutiny —
            deep learning classification, Grad-CAM explainability, Error
            Level Analysis, Frequency Domain inspection, Texture Analysis
            and Compression Artifact detection — before a
            verdict is issued.
          </p>

          <div className="hero-status">
            <span
              className={
                backendStatus === "Online"
                  ? "status-dot online"
                  : "status-dot offline"
              }
            />
            <span className="status-label">Backend — {backendStatus}</span>
            <button className="btn-ghost" onClick={checkBackend}>
              Refresh
            </button>
          </div>
        </div>
      </section>

      <section className="upload-section">
        <Upload
          selectedFile={selectedFile}
          preview={preview}
          onSelect={handleFileSelect}
        />

        <div className="action-row">
          <button
            className="btn-primary"
            disabled={loading || !selectedFile}
            onClick={handleAnalyze}
          >
            {loading ? "Analyzing..." : "Analyze Image"}
          </button>

          <button
            className="btn-ghost"
            disabled={loading}
            onClick={handleReset}
          >
            Clear
          </button>
        </div>
      </section>

      {loading && (
        <motion.div
          className="loading-block"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <Loader
            title="Analyzing Image"
            message="Running the AI model, generating Grad-CAM, extracting metadata, and computing FFT, ELA, texture and compression signatures."
          />
        </motion.div>
      )}

      {result && <Results result={result} />}
      {result?.report_url && result?.original_image && (
        <BeyondThePixels key={preview} result={result} file={selectedFile} src={preview} />
      )}
    </motion.div>
  );
}

export default Dashboard;
