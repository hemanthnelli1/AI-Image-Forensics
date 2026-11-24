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
  const formData = new FormData();
  formData.append("image", file);

  const response = await api.post("/analyze", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data;
};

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
export const healthCheck = async () => {
  const response = await api.get("/health");
  return response.data;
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
