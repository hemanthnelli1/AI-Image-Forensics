import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Retire only the closed Cloud Run endpoint. Other deployments and any
// future VITE_BACKEND_URL override still use their configured API.
const retiredBackend = "https://ai-image-forensics-x36perni6a-el.a.run.app/api";
const renderBackend = "https://ai-image-forensics-1.onrender.com/api";

export default defineConfig({
  plugins: [react()],

  define:
    process.env.VITE_BACKEND_URL?.trim().replace(/\/$/, "") === retiredBackend
      ? { "import.meta.env.VITE_BACKEND_URL": JSON.stringify(renderBackend) }
      : {},

  server: {
    host: "0.0.0.0",
    port: 5173,
    open: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
        secure: false,
      },
    },
  },

  preview: {
    host: "0.0.0.0",
    port: 4173,
  },

  build: {
    outDir: "dist",
    rollupOptions: {
      output: {
        assetFileNames: (a) =>
          a.name?.endsWith(".traineddata.gz")
            ? "ocr/[name][extname]"
            : "assets/[name]-[hash][extname]",
      },
    },
    sourcemap: false,
    minify: "esbuild",
    chunkSizeWarningLimit: 1000,
  },

  resolve: {
    alias: {
      "@": "/src",
    },
  },
});
