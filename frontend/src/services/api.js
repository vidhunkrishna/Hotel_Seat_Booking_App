import axios from "axios";

const options = {
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? "/api" : "http://localhost:9090/api"),
  withCredentials: true,
  headers: { "X-Requested-With": "XMLHttpRequest" },
};
const api = axios.create(options);

const refreshApi = axios.create(options);

let refreshPromise = null;
export function withSessionLock(action) {
  return navigator.locks ? navigator.locks.request("dining-session", action) : action();
}

export const refreshSession = async () => {
  if (!refreshPromise) {
    const originalToken = localStorage.getItem("token");
    const sessionId = localStorage.getItem("sessionId");
    refreshPromise = withSessionLock(async () => {
      if (sessionId !== localStorage.getItem("sessionId")) throw new Error("Session changed");
      const current = localStorage.getItem("token");
      if (current && current !== originalToken) return current;
      const response = await refreshApi.post("/auth/refresh");
      if (sessionId !== localStorage.getItem("sessionId")) throw new Error("Session changed");
      const token = response.data.token;
      localStorage.setItem("token", token);

      const payload = token.split(".")[1];

      const decoded = JSON.parse(
        atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
      );

      localStorage.setItem("role", decoded.role);

      window.dispatchEvent(new Event("authChanged"));

      return token;
    })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

api.interceptors.request.use((config) => {
  if (config._retry && config.sessionId !== localStorage.getItem("sessionId")) throw new Error("Session changed");
  config.sessionId = localStorage.getItem("sessionId");
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest && originalRequest.sessionId === localStorage.getItem("sessionId") &&
      !originalRequest._retry &&
      originalRequest.headers?.Authorization &&
      ![
        "/auth/login",
        "/auth/register",
        "/auth/refresh",
        "/auth/logout",
      ].includes(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        const currentToken = localStorage.getItem("token");

        const token =
          currentToken &&
          originalRequest.headers.Authorization !== `Bearer ${currentToken}`
            ? currentToken
            : await refreshSession();

        originalRequest.headers.Authorization = `Bearer ${token}`;

        return api(originalRequest);
      } catch (refreshError) {
        if (refreshError.response?.status === 401 && originalRequest.sessionId === localStorage.getItem("sessionId")) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          localStorage.removeItem("role");

          sessionStorage.setItem(
            "sessionExpired",
            "Your session has expired. Please log in again.",
          );

          window.location.replace("/login");
        }

        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default api;
export const waitForRefresh = async () => {
  if (refreshPromise) {
    await refreshPromise.catch(() => {});
  }
};
