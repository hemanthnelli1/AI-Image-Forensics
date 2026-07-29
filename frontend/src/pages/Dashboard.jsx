import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

import Upload from "../components/Upload";
import Results from "../components/Results";
import Loader from "../components/Loader";

import { uploadImage, healthCheck } from "../api";

function Dashboard() {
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
    if (!file) return;

    setSelectedFile(file);
    setResult(null);

    const url = URL.createObjectURL(file);
    setPreview(url);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;

    try {
      setLoading(true);

      const response = await uploadImage(selectedFile);

      console.log(response);

      setResult(response);
      setBackendStatus("Online");
      toast.success("Analysis completed!");
    } catch (error) {
      console.error(error);

      toast.error("Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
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
    </motion.div>
  );
}

export default Dashboard;