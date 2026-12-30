import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, Trash2, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

const MAX_SIZE = 20 * 1024 * 1024;

function Upload({ selectedFile, preview, onSelect }) {
  const onDrop = useCallback(
    (acceptedFiles, rejectedFiles) => {
      if (rejectedFiles.length > 0) {
        const reason = rejectedFiles[0].errors[0];

        if (reason.code === "file-too-large") {
          toast.error("Maximum file size is 20 MB.");
          return;
        }

        toast.error("Only image files are supported.");
        return;
      }

      if (!acceptedFiles.length) return;

      onSelect(acceptedFiles[0]);
    },
    [onSelect]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    maxSize: MAX_SIZE,
    accept: {
      "image/*": [],
    },
    onDrop,
  });

  return (
    <motion.div
      className="upload-block"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      {!selectedFile ? (
        <div
          {...getRootProps()}
          className={isDragActive ? "dropzone active" : "dropzone"}
        >
          <input {...getInputProps()} />

          <UploadCloud size={40} />

          <h2>{isDragActive ? "Drop Image Here" : "Drag & Drop Image"}</h2>

          <p>or click to browse your computer</p>

          <span className="dropzone-meta">
            Still JPG · PNG · BMP · WEBP / 20 MiB · 24 MP / Paste with Ctrl + V
          </span>
        </div>
      ) : (
        <div className="preview-block">
          <div className="preview-frame">
            <img src={preview} alt="Preview" />
          </div>

          <div className="preview-info">
            <span>{selectedFile.name}</span>
            <span>{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>
          </div>

          <div className="preview-actions">
            <button className="btn-secondary" {...getRootProps()}>
              <input {...getInputProps()} />
              <RefreshCw size={16} />
              Replace
            </button>

            <button className="btn-ghost" onClick={() => onSelect(null)}>
              <Trash2 size={16} />
              Remove
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default Upload;
