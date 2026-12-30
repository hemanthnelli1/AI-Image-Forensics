import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || "/api",
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor
api.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      console.error("API Error:", error.response.data);
    } else if (error.request) {
      console.error("No response from backend.");
    } else {
      console.error(error.message);
    }

    return Promise.reject(error);
  }
);

/* -----------------------------
   Upload Image
------------------------------*/
export const uploadImage = async (file) => {
  // Wait for a sleeping instance before sending image bytes. Never replay a POST.
  if (pendingHealth) await pendingHealth;
  const formData = new FormData();
  formData.append("image", file);

  const response = await api.post("/analyze", formData, {
    timeout: 300000,
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data;
};

// The lightweight function can classify while the full forensics service wakes.
export async function quickVerdict(file) {
  const { data } = await axios.post("/api/verdict", file, {
    headers: { "Content-Type": file.type || "application/octet-stream" },
    timeout: 15000,
  });
  if (!data?.success || !Number.isFinite(data.raw_score)) throw new Error("No verdict");
  const probability = (data.raw_score * 100).toFixed(2) + "%";
  return {
    ...data,
    analysis: {
      Prediction: data.prediction,
      Confidence: (data.confidence * 100).toFixed(2) + "%",
      "AI Probability": probability,
      "Overall Risk": probability,
    },
  };
}

/* -----------------------------
   Prediction History
------------------------------*/
export const fetchHistory = async () => {
  const response = await api.get("/history");
  return response.data;
};

/* -----------------------------
   Health Check
------------------------------*/
let pendingHealth;

async function checkWhenReady() {
  for (let attempt = 0; ; attempt++) {
    try {
      const { data } = await api.get("/health", { timeout: 45000 });
      if (typeof data?.success === "boolean") return data;
      // A hosting provider can return an HTML startup page with status 200.
      if (attempt >= 3) return { success: false };
    } catch (error) {
      const status = error.response?.status;
      if (attempt >= 3 || (status && ![502, 503, 504].includes(status))) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
  }
}

export const healthCheck = () => {
  if (!pendingHealth) {
    pendingHealth = checkWhenReady().finally(() => { pendingHealth = null; });
  }
  return pendingHealth;
};

/* -----------------------------
   Download Report
------------------------------*/
export const downloadReport = async (id) => {
  const response = await api.get(`/report/${id}`, {
    responseType: "blob",
  });

  return response.data;
};

export default api;
