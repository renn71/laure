import axios, { AxiosError } from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export const api = axios.create({
  baseURL: API_URL,
});

let refreshPromise: Promise<string> | null = null;

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("accessToken");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err: AxiosError) => {
    const original = err.config as typeof err.config & { _retry?: boolean };
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem("refreshToken");
      if (!refresh) {
        if (typeof window !== "undefined") window.location.href = "/login";
        return Promise.reject(err);
      }
      try {
        if (!refreshPromise) {
          refreshPromise = (async () => {
            const { data } = await axios.post<{ data: { accessToken: string } }>(
              `${API_URL}/auth/refresh`,
              { refreshToken: refresh }
            );
            localStorage.setItem("accessToken", data.data.accessToken);
            return data.data.accessToken;
          })();
        }
        const token = await refreshPromise;
        refreshPromise = null;
        original.headers!.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        refreshPromise = null;
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        if (typeof window !== "undefined") window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);
