import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api",
  timeout: 15000,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? "";
    const isAuthRequest =
      url.includes("/login") ||
      url.includes("/register") ||
      url.includes("/forgot-password") ||
      url.includes("/reset-password");

    const skipAuthRedirect = Boolean(error.config?.skipAuthRedirect);

    const emailVerificationUrl = url.includes("/email/verification-notification");

    const onEmailVerificationFlow =
      window.location.pathname.startsWith("/verify-email") ||
      window.location.pathname.startsWith("/delete-account");

    if (
      error.response?.status === 403 &&
      !emailVerificationUrl &&
      !skipAuthRedirect &&
      error.response?.data?.message?.toLowerCase?.().includes("email")
    ) {
      if (!onEmailVerificationFlow) {
        window.location.href = "/verify-email";
      }
    }

    const suspended =
      error.response?.status === 403 &&
      String(error.response?.data?.message || "")
        .toLowerCase()
        .includes("suspended");

    if (
      error.response?.status === 503 &&
      error.response?.data?.maintenance &&
      !skipAuthRedirect
    ) {
      window.dispatchEvent(
        new CustomEvent("spinluck:maintenance", {
          detail: { message: error.response?.data?.message || "" },
        }),
      );
    }

    if (
      (error.response?.status === 401 || suspended) &&
      !isAuthRequest &&
      !skipAuthRedirect
    ) {
      const hadToken = Boolean(localStorage.getItem("token"));

      localStorage.removeItem("token");
      localStorage.removeItem("user");

      if (hadToken && !window.location.pathname.startsWith("/login")) {
        const msg = suspended
          ? encodeURIComponent(error.response?.data?.message || "")
          : "";
        window.location.href = msg
          ? `/login?message=${msg}`
          : "/login";
      }
    }

    return Promise.reject(error);
  },
);

export default api;
