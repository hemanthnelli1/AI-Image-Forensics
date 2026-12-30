import ImageViewer from "./ImageViewer";

function ImageComparison({ result }) {
  if (!result) return null;

  // Backend URL
  const API = (
    import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || "/api"
  ).replace("/api", "");

  const images = [
    {
      title: "Original",
      src: result.original_image ? `${API}${result.original_image}` : null,
    },
    {
      title: "ELA",
      src: result.ela_image ? `${API}${result.ela_image}` : null,
    },
    {
      title: "FFT",
      src: result.fft_image ? `${API}${result.fft_image}` : null,
    },
    {
      title: "Texture",
      src: result.texture_image ? `${API}${result.texture_image}` : null,
    },
    {
      title: "Grad-CAM",
      src: result.gradcam_image ? `${API}${result.gradcam_image}` : null,
    },
  ].map((item, index) => ({
    ...item,
    src: result.previews?.[index] || item.src,
  })).filter((item) => item.src);

  if (!images.length) return null;

  return (
    <section>
      <h2 className="section-heading">Forensic Image Comparison</h2>

      <div className="comparison-grid">
        {images.map((image) => (
          <ImageViewer key={image.title} title={image.title} src={image.src} />
        ))}
      </div>
    </section>
  );
}

export default ImageComparison;
