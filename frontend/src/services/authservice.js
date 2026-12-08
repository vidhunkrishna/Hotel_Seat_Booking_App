import api, { withSessionLock } from "./api.js";
export const getProfile = async () => (await api.get("/users/me")).data;
export const updateProfile = async fields => (await api.patch("/users/me", fields)).data;
export const changePassword = async (currentPassword, newPassword) =>
  (await api.patch("/users/me/password", { currentPassword, newPassword })).data;
export const getUsers = async () => (await api.get("/users")).data;
export const updateRole = async (id, role) => (await api.patch(`/users/${id}/role`, { role })).data;
export const deleteUser = async id => (await api.delete(`/users/${id}`)).data;
export const loginapi = async (userData) => {
  return withSessionLock(async () => {
    const { data } = await api.post("/auth/login", userData);
    localStorage.setItem("sessionId", crypto.randomUUID());
    localStorage.setItem("token", data.token);
    localStorage.setItem("role", data.user.role);
    window.dispatchEvent(new Event("authChanged"));
    return data;
  });
};
export const registerapi = async (userData) => {
  const response = await api.post("/auth/register", userData);
  return response.data;
};
export const logoutapi = async () => {
  const response = await api.post("/auth/logout");
  return response.data;
};
