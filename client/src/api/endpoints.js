import { apiClient } from "./client";

export const publicApi = {
  health: () => apiClient.get("/health").then((r) => r.data.data),
  stats: () => apiClient.get("/public/stats").then((r) => r.data.data),
};

export const authApi = {
  me: () => apiClient.get("/auth/me").then((r) => r.data.data),
  register: (payload) => apiClient.post("/auth/register", payload).then((r) => r.data.data),
  login: (payload) => apiClient.post("/auth/login", payload).then((r) => r.data.data),
  logout: () => apiClient.post("/auth/logout").then((r) => r.data),
  verifyOtp: (payload) => apiClient.post("/auth/verify-otp", payload).then((r) => r.data.data),
  resendOtp: (payload = {}) => apiClient.post("/auth/resend-otp", payload).then((r) => r.data.data),
  changePassword: (payload) => apiClient.patch("/auth/change-password", payload).then((r) => r.data),
};

export const userApi = {
  updateMe: (payload) => apiClient.patch("/users/me", payload).then((r) => r.data.data),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append("avatar", file);
    return apiClient
      .post("/users/me/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data.data);
  },
  removeAvatar: () => apiClient.delete("/users/me/avatar").then((r) => r.data.data),
  requestPhoneChange: (payload) =>
    apiClient.post("/users/me/phone/request-change", payload).then((r) => r.data.data),
  verifyPhoneChange: (payload) =>
    apiClient.post("/users/me/phone/verify", payload).then((r) => r.data.data),
};

export const donorApi = {
  upgrade: (payload) => apiClient.post("/donor/upgrade", payload).then((r) => r.data.data),
  profile: () => apiClient.get("/donor/profile").then((r) => r.data.data),
  updateProfile: (payload) => apiClient.patch("/donor/profile", payload).then((r) => r.data.data),
  toggleAvailability: (isAvailable) =>
    apiClient.patch("/donor/availability", { isAvailable }).then((r) => r.data.data),
  confirmAvailability: () => apiClient.post("/donor/availability/confirm").then((r) => r.data.data),
  stats: () => apiClient.get("/donor/stats").then((r) => r.data.data),
  history: () => apiClient.get("/donor/history").then((r) => r.data.data),
};

export const requestsApi = {
  create: (payload) => apiClient.post("/requests", payload).then((r) => r.data.data),
  mine: () => apiClient.get("/requests/mine").then((r) => r.data.data),
  getById: (id) => apiClient.get(`/requests/${id}`).then((r) => r.data.data),
  cancel: (id) => apiClient.patch(`/requests/${id}/cancel`).then((r) => r.data.data),
  respond: (id, action) =>
    apiClient.post(`/requests/${id}/respond`, { action }).then((r) => r.data.data),
  confirmDonation: (id, payload) =>
    apiClient.post(`/requests/${id}/confirm-donation`, payload).then((r) => r.data.data),
  notifyDonor: (id, donorId) =>
    apiClient.post(`/requests/${id}/notify-donor`, { donorId }).then((r) => r.data),
};

export const donorsSearchApi = {
  search: (params) => apiClient.get("/donors/search", { params }).then((r) => r.data.data),
  aiInsights: (payload) => apiClient.post("/donors/ai-insights", payload).then((r) => r.data.data),
};

export const notificationsApi = {
  list: (params = {}) => apiClient.get("/notifications", { params }).then((r) => r.data.data),
  unreadCount: () => apiClient.get("/notifications/unread-count").then((r) => r.data.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => apiClient.patch("/notifications/read-all").then((r) => r.data),
};

export const chatApi = {
  conversations: () => apiClient.get("/chats").then((r) => r.data.data),
  messages: (id, params = {}) =>
    apiClient.get(`/chats/${id}/messages`, { params }).then((r) => r.data.data),
  markRead: (id) => apiClient.patch(`/chats/${id}/read`).then((r) => r.data),
  block: (id) => apiClient.post(`/chats/${id}/block`).then((r) => r.data.data),
  report: (payload) => apiClient.post("/reports", payload).then((r) => r.data.data),
};
