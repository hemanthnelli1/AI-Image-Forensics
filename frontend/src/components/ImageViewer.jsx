import { useState } from "react";
import { ZoomIn, ZoomOut, RotateCcw, Maximize2 } from "lucide-react";

function ImageViewer({ title, src }) {
  const [zoom, setZoom] = useState(1);

  if (!src) return null;

  const zoomIn = () => setZoom((z) => Math.min(z + 0.25, 4));
  const zoomOut = () => setZoom((z) => Math.max(z - 0.25, 1));
  const reset = () => setZoom(1);
  const fullscreen = () => window.open(src, "_blank");

  return (
    <div className="comparison-tile">
      <div className="tile-frame">
        <img
          src={src}
          alt={title}
          style={{ transform: `scale(${zoom})` }}
          draggable={false}
        />

        <div className="tile-controls">
          <button onClick={zoomIn} aria-label="Zoom in">
            <ZoomIn size={14} />
          </button>
          <button onClick={zoomOut} aria-label="Zoom out">
            <ZoomOut size={14} />
          </button>
          <button onClick={reset} aria-label="Reset zoom">
            <RotateCcw size={14} />
          </button>
          <button onClick={fullscreen} aria-label="Open full size">
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      <span className="tile-label">{title}</span>
    </div>
  );
}

export default ImageViewer;
