import { logoutapi } from "@/services/authservice.js";
import { refreshSession, waitForRefresh } from "@/services/api.js";
export const clearAuth = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event("authChanged"));
};
export const logout = async () => {
  await waitForRefresh();
  await logoutapi();
  clearAuth();
};
export const decodeToken = (token) => {
  try {
    const payload = token.split(".")[1];

    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
};
export const isTokenValid = (token) => {
  if (!token) return false;

  const decoded = decodeToken(token);

  if (!decoded?.exp) return false;

  return decoded.exp * 1000 > Date.now();
};
export const restoreSession = async () => {
  const hadSession = Boolean(
    localStorage.getItem("token") || localStorage.getItem("role"),
  );
  let token = localStorage.getItem("token");

  try {
    if (!isTokenValid(token)) {
      token = await refreshSession();
    }

    const decoded = decodeToken(token);

    if (!decoded?.role) {
      clearAuth();
      return null;
    }

    localStorage.setItem("role", decoded.role);

    return {
      isAuthenticated: true,
      role: decoded.role,
      userId: decoded.userId,
    };
  } catch (error) {
    if (error.response?.status === 401) {
      if (hadSession) {
        sessionStorage.setItem(
          "sessionExpired",
          "Your session has expired. Please log in again.",
        );
      }

      clearAuth();
      return null;
    }

    throw error;
  }
};

