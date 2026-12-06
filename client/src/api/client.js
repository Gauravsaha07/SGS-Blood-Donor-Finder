import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL || "/api";

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export const getApiErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
};
