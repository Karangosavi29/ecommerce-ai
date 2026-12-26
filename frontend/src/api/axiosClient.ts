import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1",
  withCredentials: true, // send httpOnly cookies (accessToken/refreshToken)
  headers: {
    "Content-Type": "application/json",
  },
});

// Prevent multiple simultaneous refresh calls when several requests
// fail with 401 at the same time.
let isRefreshing = false;
let pendingQueue: { resolve: () => void; reject: (err: unknown) => void }[] = [];

const processQueue = (error: unknown) => {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve();
  });
  pendingQueue = [];
};

// Extra hook the authStore attaches to, so a failed refresh can force
// local logout state without creating a circular import.
declare module "axios" {
  interface AxiosInstance {
    onRefreshFailed?: () => void;
  }
}

axiosClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    const isAuthEndpoint =
      originalRequest?.url?.includes("/auth/login") ||
      originalRequest?.url?.includes("/auth/register") ||
      originalRequest?.url?.includes("/auth/refresh-token");

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        originalRequest._retry = true;
        return new Promise<void>((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        })
          .then(() => axiosClient(originalRequest))
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await axiosClient.post("/auth/refresh-token");
        processQueue(null);
        return axiosClient(originalRequest);
      } catch {
        // Another tab may have refreshed first and already set new cookies, so try once more.
        try {
          const response = await axiosClient(originalRequest);
          processQueue(null);
          return response;
        } catch (retryError) {
          processQueue(retryError);
          if ((retryError as AxiosError).response?.status === 401) axiosClient.onRefreshFailed?.();
          return Promise.reject(retryError);
        }
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
axiosClient.interceptors.response.use((response) => {
  if (
    response.data &&
    typeof response.data === "object" &&
    "success" in response.data &&
    "data" in response.data
  ) {
    response.data = response.data.data;
  }
  return response;
});

export default axiosClient;