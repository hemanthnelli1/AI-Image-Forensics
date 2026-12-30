import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || "/api",
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
  },
});

const browserKey = "truelensx-owner-v2";
export const nonce = () => crypto.randomUUID().replaceAll("-", "");
let key;
try {
  key = localStorage.getItem(browserKey) || nonce() + nonce();
  localStorage.setItem(browserKey, key);
} catch {
  key = nonce() + nonce();
}
api.defaults.headers.common["X-Case-Key"] = key;
export const asset = (path) =>
  new URL(path, new URL(api.defaults.baseURL, location.href)).href;
export const uploadImage = async (file, id, signal) => {
  if (pendingHealth) await pendingHealth.catch(() => null);
  const form = new FormData();
  form.append("image", file);
  const { data } = await api.post("/analyze", form, {
    signal,
    timeout: 300000,
    headers: { "X-Job": id, "Content-Type": "multipart/form-data" },
  });
  if (!data?.findings)
    throw Error(
      "The investigation service is still starting. Try again shortly.",
    );
  return data;
};
export async function quickVerdict(file, signal) {
  const { data } = await axios.post("/api/verdict", file, {
    signal,
    timeout: 15000,
    headers: { "Content-Type": file.type },
  });
  if (!Number.isFinite(data?.raw_score)) throw Error("No preview");
  return data.raw_score;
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
      if (attempt >= 3 || (status && ![502, 503, 504].includes(status)))
        throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
  }
}

export const healthCheck = () => {
  if (!pendingHealth) {
    pendingHealth = checkWhenReady().finally(() => {
      pendingHealth = null;
    });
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
